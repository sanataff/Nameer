import assert from 'node:assert/strict'
import test from 'node:test'
import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Notification } from '../../models/Notification.js'
import { Order, type OrderDocument } from '../../models/Order.js'
import { Producer } from '../../models/Producer.js'
import { Product } from '../../models/Product.js'
import {
  createOrder,
  getOrder,
  listOrders,
  transitionOrderStatus,
} from './orders.service.js'

const cafeId = new Types.ObjectId()
// Product.producerId and Order.producerId both store the producer's User id.
const producerOwnerId = new Types.ObjectId()
const producerProfileId = new Types.ObjectId()
const productId = new Types.ObjectId()
const orderId = new Types.ObjectId()
const deliveryAt = new Date('2026-12-01T10:00:00.000Z')

const cafeUser = {
  id: String(cafeId),
  clerkId: 'mock:cafe',
  email: 'cafe@example.test',
  name: 'Mock cafe',
  role: 'cafe' as const,
  status: 'active' as const,
  profile: null,
  profileCompleted: true,
}

const producerUser = {
  ...cafeUser,
  id: String(producerOwnerId),
  clerkId: 'mock:producer',
  role: 'producer' as const,
}

function fakeProducer() {
  return new Producer({
    _id: producerProfileId,
    ownerId: producerOwnerId,
    name: { en: 'Gulf Bakery', ar: 'مخبز الخليج' },
    city: 'Riyadh',
    status: 'approved',
  })
}

function fakeProduct(overrides: Record<string, unknown> = {}) {
  return new Product({
    _id: productId,
    producerId: producerOwnerId,
    name: { en: 'Sourdough loaf', ar: 'خبز الساوردو' },
    category: 'bakery',
    price: 26,
    quantity: 12,
    availability: 'available',
    ...overrides,
  })
}

function fakeOrder(overrides: Record<string, unknown> = {}) {
  const order = new Order({
    _id: orderId,
    cafeId,
    producerId: producerOwnerId,
    items: [{
      productId,
      productName: { en: 'Sourdough loaf', ar: 'خبز الساوردو' },
      quantity: 2,
      unitPrice: 26,
    }],
    address: 'Olaya, Riyadh',
    payment: 'cash',
    status: 'placed',
    ...overrides,
  })
  order.createdAt = deliveryAt
  order.updatedAt = deliveryAt
  return order
}

type OrderModelStub = {
  create: (input: unknown) => Promise<OrderDocument>
  find: (filter: unknown) => {
    sort: (sort: unknown) => {
      skip: (count: number) => {
        limit: (count: number) => Promise<OrderDocument[]>
      }
    }
  }
  countDocuments: (filter: unknown) => Promise<number>
  findById: (id: unknown) => Promise<OrderDocument | null>
  findOneAndUpdate: (
    filter: unknown,
    update: unknown,
    options: unknown,
  ) => Promise<OrderDocument | null>
}

type ProductModelStub = {
  find: (filter: unknown) => Promise<ReturnType<typeof fakeProduct>[]>
}

type ProducerModelStub = {
  findOne: (filter: unknown) => Promise<ReturnType<typeof fakeProducer> | null>
}

test('places an order with server-owned snapshots and notifies its producer after saving', async (t) => {
  const orderModel = Order as unknown as OrderModelStub
  const productModel = Product as unknown as ProductModelStub
  const producerModel = Producer as unknown as ProducerModelStub
  const originalCreate = orderModel.create
  const originalProductFind = productModel.find
  const originalProducerFindOne = producerModel.findOne
  let savedOrder: OrderDocument | undefined
  const notify = t.mock.method(Notification, 'create', async (_input: unknown) => savedOrder)

  productModel.find = async () => [fakeProduct()]
  producerModel.findOne = async (filter) => {
    const ownerId = (filter as { ownerId?: unknown }).ownerId
    return String(ownerId) === String(producerOwnerId) ? fakeProducer() : null
  }
  orderModel.create = async (input) => {
    const order = new Order(input)
    await order.validate()
    order.createdAt = deliveryAt
    order.updatedAt = deliveryAt
    savedOrder = order
    return order
  }

  try {
    const result = await createOrder({
      items: [{ productId: String(productId), quantity: 2 }],
      address: 'Olaya, Riyadh',
      payment: 'cash',
    }, cafeUser)

    assert.equal(result.cafeId, String(cafeId))
    // The order points at the producer's User id, not the Producer profile id.
    assert.equal(result.producerId, String(producerOwnerId))
    assert.equal(result.address, 'Olaya, Riyadh')
    assert.equal(result.payment, 'cash')
    assert.equal(result.deliveryAt, null)
    assert.equal(result.note, null)
    assert.equal(result.items[0].unitPrice, 26)
    assert.equal(result.totalAmount, 52)
    assert.equal(notify.mock.callCount(), 1)
    assert.ok(savedOrder)
    assert.equal(await notify.mock.calls[0].result, savedOrder)
    assert.deepEqual(notify.mock.calls[0].arguments[0], {
      recipientId: producerOwnerId,
      eventId: `order:${savedOrder._id}:placed`,
      type: 'order_placed',
      orderId: savedOrder._id,
    })

    orderModel.create = async () => { throw new Error('order write failed') }
    await assert.rejects(createOrder({
      items: [{ productId: String(productId), quantity: 2 }],
      address: 'Olaya, Riyadh',
      payment: 'cash',
    }, cafeUser), /order write failed/)
    assert.equal(notify.mock.callCount(), 1)
  } finally {
    orderModel.create = originalCreate
    productModel.find = originalProductFind
    producerModel.findOne = originalProducerFindOne
  }
})

test('rejects unavailable products, over-ordering and products from multiple producers', async () => {
  const productModel = Product as unknown as ProductModelStub
  const originalFind = productModel.find
  const input = {
    items: [{ productId: String(productId), quantity: 1 }],
    address: 'Olaya, Riyadh',
    payment: 'cash' as const,
  }

  try {
    productModel.find = async () => [fakeProduct({ availability: 'unavailable' })]
    await assert.rejects(
      createOrder(input, cafeUser),
      (error: unknown) => error instanceof ApiError && error.code === 'PRODUCT_UNAVAILABLE',
    )

    productModel.find = async () => [fakeProduct({ quantity: 0 })]
    await assert.rejects(
      createOrder(input, cafeUser),
      (error: unknown) =>
        error instanceof ApiError &&
        error.code === 'INSUFFICIENT_PRODUCT_QUANTITY',
    )

    const secondProductId = new Types.ObjectId()
    productModel.find = async () => [
      fakeProduct(),
      fakeProduct({ _id: secondProductId, producerId: new Types.ObjectId() }),
    ]
    await assert.rejects(
      createOrder({
        ...input,
        items: [
          { productId: String(productId), quantity: 1 },
          { productId: String(secondProductId), quantity: 1 },
        ],
      }, cafeUser),
      (error: unknown) =>
        error instanceof ApiError &&
        error.code === 'MULTIPLE_PRODUCERS_NOT_SUPPORTED',
    )
  } finally {
    productModel.find = originalFind
  }
})

test('rejects products whose producer is not approved', async () => {
  const productModel = Product as unknown as ProductModelStub
  const producerModel = Producer as unknown as ProducerModelStub
  const originalFind = productModel.find
  const originalProducerFindOne = producerModel.findOne

  productModel.find = async () => [fakeProduct()]
  producerModel.findOne = async (filter) => {
    assert.deepEqual(filter, { ownerId: String(producerOwnerId), status: 'approved' })
    return null
  }

  try {
    await assert.rejects(
      createOrder({
        items: [{ productId: String(productId), quantity: 1 }],
        address: 'Olaya, Riyadh',
        payment: 'mada',
      }, cafeUser),
      (error: unknown) =>
        error instanceof ApiError && error.code === 'PRODUCER_NOT_APPROVED',
    )
  } finally {
    productModel.find = originalFind
    producerModel.findOne = originalProducerFindOne
  }
})

test('scopes order lists and detail access to the authenticated participant', async () => {
  const orderModel = Order as unknown as OrderModelStub
  const originalFind = orderModel.find
  const originalCount = orderModel.countDocuments
  const originalFindById = orderModel.findById
  const filters: Record<string, unknown>[] = []

  orderModel.find = (filter) => {
    filters.push(filter as Record<string, unknown>)
    return {
      sort: () => ({
        skip: () => ({
          limit: async () => [fakeOrder()],
        }),
      }),
    }
  }
  orderModel.countDocuments = async () => 1

  try {
    await listOrders(cafeUser, { page: 1, limit: 12 })
    await listOrders(producerUser, { page: 1, limit: 12 })
    assert.equal(String(filters[0].cafeId), String(cafeId))
    // Scoping uses the producer's User id, so no Producer lookup is needed.
    assert.equal(String(filters[1].producerId), String(producerOwnerId))

    orderModel.findById = async () => fakeOrder()
    const ownOrder = await getOrder(String(orderId), cafeUser)
    assert.equal(ownOrder.id, String(orderId))

    const producerOrder = await getOrder(String(orderId), producerUser)
    assert.equal(producerOrder.id, String(orderId))

    const otherCafe = { ...cafeUser, id: String(new Types.ObjectId()) }
    await assert.rejects(
      getOrder(String(orderId), otherCafe),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'ORDER_NOT_FOUND',
    )

    await assert.rejects(
      getOrder(String(orderId), {
        ...producerUser,
        id: String(new Types.ObjectId()),
      }),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'ORDER_NOT_FOUND',
    )
  } finally {
    orderModel.find = originalFind
    orderModel.countDocuments = originalCount
    orderModel.findById = originalFindById
  }
})

test('notifies the correct recipients only after authorized status changes are saved', async (t) => {
  const orderModel = Order as unknown as OrderModelStub
  const originalFindById = orderModel.findById
  const originalFindOneAndUpdate = orderModel.findOneAndUpdate
  const notify = t.mock.method(Notification, 'create', async (_input: unknown) => {})

  orderModel.findById = async () => fakeOrder()
  orderModel.findOneAndUpdate = async (_filter, update) => {
    const changes = (update as { $set: { status: string; completedAt?: Date } }).$set
    if (changes.status === 'completed') {
      assert.deepEqual(_filter, { _id: orderId, status: 'ready' })
      assert.ok(changes.completedAt instanceof Date)
    } else {
      assert.equal('completedAt' in changes, false)
    }
    return fakeOrder(changes)
  }

  try {
    const accepted = await transitionOrderStatus(String(orderId), 'accepted', producerUser)
    assert.equal(accepted.status, 'accepted')

    await assert.rejects(
      transitionOrderStatus(String(orderId), 'accepted', cafeUser),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 403 &&
        error.code === 'ORDER_STATUS_FORBIDDEN',
    )

    await assert.rejects(
      transitionOrderStatus(String(orderId), 'cancelled', producerUser),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 403 &&
        error.code === 'ORDER_STATUS_FORBIDDEN',
    )

    const cancelled = await transitionOrderStatus(String(orderId), 'cancelled', cafeUser)
    assert.equal(cancelled.status, 'cancelled')

    const stages = [
      ['placed', 'rejected'],
      ['accepted', 'preparing'],
      ['preparing', 'ready'],
      ['ready', 'completed'],
    ] as const
    for (const [current, next] of stages) {
      orderModel.findById = async () => fakeOrder({ status: current })
      await transitionOrderStatus(String(orderId), next, producerUser)
    }

    orderModel.findById = async () => fakeOrder()
    await assert.rejects(transitionOrderStatus(String(orderId), 'ready', producerUser), {
      code: 'INVALID_ORDER_TRANSITION',
    })
    orderModel.findOneAndUpdate = async () => null
    await assert.rejects(transitionOrderStatus(String(orderId), 'accepted', producerUser), {
      code: 'ORDER_STATUS_CONFLICT',
    })

    assert.deepEqual(notify.mock.calls.map((call) => call.arguments[0]),
      ['accepted', 'cancelled', 'rejected', 'preparing', 'ready', 'completed'].map((status) => ({
        recipientId: status === 'cancelled' ? producerOwnerId : cafeId,
        type: `order_${status}`,
        eventId: `order:${orderId}:${status}`,
        orderId,
      })),
    )

    orderModel.findOneAndUpdate = async () => fakeOrder({ status: 'accepted' })
    notify.mock.mockImplementation(async () => { throw new Error('notification write failed') })
    const log = t.mock.method(console, 'error', () => {})
    const saved = await transitionOrderStatus(String(orderId), 'accepted', producerUser)
    assert.equal(saved.status, 'accepted')
    assert.equal(log.mock.callCount(), 1)
  } finally {
    orderModel.findById = originalFindById
    orderModel.findOneAndUpdate = originalFindOneAndUpdate
  }
})
