import assert from 'node:assert/strict'
import test from 'node:test'
import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Order } from '../../models/Order.js'
import { Review, type ReviewDocument } from '../../models/Review.js'
import { createReviewSchema } from './reviews.schema.js'
import { createOrderReview } from './reviews.service.js'

const cafeId = new Types.ObjectId()
const orderId = new Types.ObjectId()
const productIds = [new Types.ObjectId(), new Types.ObjectId()]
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

function fakeOrder(overrides: Record<string, unknown> = {}) {
  return new Order({
    _id: orderId,
    cafeId,
    producerId: new Types.ObjectId(),
    items: productIds.map((productId) => ({
      productId,
      productName: { en: 'Product', ar: 'منتج' },
      quantity: 1,
      unitPrice: 10,
    })),
    totalAmount: 20,
    address: 'Riyadh',
    payment: 'cash',
    status: 'completed',
    ...overrides,
  })
}

function isApiError(code: string, statusCode: number) {
  return (error: unknown) =>
    error instanceof ApiError &&
    error.code === code &&
    error.statusCode === statusCode
}

test('validates rating and optional comment without accepting trusted references', () => {
  assert.deepEqual(createReviewSchema.parse({
    rating: 4,
    comment: '  Good order  ',
  }), {
    rating: 4,
    comment: 'Good order',
  })
  assert.equal(createReviewSchema.safeParse({ rating: 0 }).success, false)
  assert.equal(createReviewSchema.safeParse({ rating: 3.5 }).success, false)
  assert.equal(createReviewSchema.safeParse({ rating: 5, comment: 'x'.repeat(1001) }).success, false)
  assert.equal(createReviewSchema.safeParse({
    rating: 5,
    orderId: String(orderId),
  }).success, false)
})

test('creates a review using the completed order and authenticated cafe references', async () => {
  const orderModel = Order as unknown as { findById: (id: unknown) => Promise<ReturnType<typeof fakeOrder> | null> }
  const reviewModel = Review as unknown as {
    create: (input: Record<string, unknown>) => Promise<ReviewDocument>
  }
  const originalFindById = orderModel.findById
  const originalCreate = reviewModel.create
  let createdInput: Record<string, unknown> | undefined

  orderModel.findById = async () => fakeOrder()
  reviewModel.create = async (input) => {
    createdInput = input
    const review = new Review({ _id: new Types.ObjectId(), ...input })
    await review.validate()
    review.createdAt = new Date('2026-12-02T10:00:00.000Z')
    review.updatedAt = review.createdAt
    return review
  }

  try {
    const result = await createOrderReview(
      String(orderId),
      { rating: 4, comment: 'Good order' },
      cafeUser,
    )

    assert.deepEqual(createdInput?.productIds, productIds)
    assert.equal(String(createdInput?.orderId), String(orderId))
    assert.equal(String(createdInput?.cafeId), String(cafeId))
    assert.equal(result.rating, 4)
    assert.deepEqual(result.productIds, productIds.map(String))
    assert.equal(result.comment, 'Good order')
  } finally {
    orderModel.findById = originalFindById
    reviewModel.create = originalCreate
  }
})

test('rejects invalid or missing orders, foreign cafes, and incomplete orders', async () => {
  const orderModel = Order as unknown as { findById: (id: unknown) => Promise<ReturnType<typeof fakeOrder> | null> }
  const originalFindById = orderModel.findById

  try {
    await assert.rejects(
      createOrderReview('invalid', { rating: 3 }, cafeUser),
      isApiError('INVALID_ORDER_ID', 400),
    )

    orderModel.findById = async () => null
    await assert.rejects(
      createOrderReview(String(orderId), { rating: 3 }, cafeUser),
      isApiError('ORDER_NOT_FOUND', 404),
    )

    orderModel.findById = async () => fakeOrder({ cafeId: new Types.ObjectId() })
    await assert.rejects(
      createOrderReview(String(orderId), { rating: 3 }, cafeUser),
      isApiError('ORDER_NOT_FOUND', 404),
    )

    for (const status of ['placed', 'cancelled', 'rejected', 'accepted', 'preparing', 'ready']) {
      orderModel.findById = async () => fakeOrder({ status })
      await assert.rejects(
        createOrderReview(String(orderId), { rating: 3 }, cafeUser),
        isApiError('ORDER_NOT_COMPLETED', 409),
      )
    }
  } finally {
    orderModel.findById = originalFindById
  }
})

test('maps existing and concurrent unique-index conflicts without a preflight query', async () => {
  const orderModel = Order as unknown as { findById: (id: unknown) => Promise<ReturnType<typeof fakeOrder> | null> }
  const reviewModel = Review as unknown as {
    create: (input: Record<string, unknown>) => Promise<ReviewDocument>
  }
  const originalFindById = orderModel.findById
  const originalCreate = reviewModel.create

  orderModel.findById = async () => fakeOrder()

  try {
    const savedOrderIds = new Set<string>()
    reviewModel.create = async (input) => {
      const key = String(input.orderId)
      if (savedOrderIds.has(key)) {
        throw Object.assign(new Error('duplicate key'), { code: 11000 })
      }

      savedOrderIds.add(key)
      const review = new Review({ _id: new Types.ObjectId(), ...input })
      await review.validate()
      review.createdAt = new Date('2026-12-02T10:00:00.000Z')
      review.updatedAt = review.createdAt
      return review
    }

    const [first, second] = await Promise.allSettled([
      createOrderReview(String(orderId), { rating: 3 }, cafeUser),
      createOrderReview(String(orderId), { rating: 4 }, cafeUser),
    ])
    assert.equal([first, second].filter((result) => result.status === 'fulfilled').length, 1)
    const rejected = [first, second].find((result) => result.status === 'rejected')
    assert.ok(rejected?.status === 'rejected')
    assert.ok(isApiError('DUPLICATE_REVIEW', 409)(rejected.reason))

    reviewModel.create = async () => {
      throw new Error('database unavailable')
    }
    await assert.rejects(
      createOrderReview(String(orderId), { rating: 3 }, cafeUser),
      (error: unknown) => error instanceof Error && error.message === 'database unavailable',
    )
  } finally {
    orderModel.findById = originalFindById
    reviewModel.create = originalCreate
  }
})
