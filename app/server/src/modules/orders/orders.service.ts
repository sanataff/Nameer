import { Types, type QueryFilter } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Order, type OrderDocument, type OrderStatus } from '../../models/Order.js'
import { Producer } from '../../models/Producer.js'
import { Product } from '../../models/Product.js'
import { createNotification } from '../notifications/notifications.service.js'
import type { CreateOrderInput, ListOrdersQuery } from './orders.schema.js'
import { assertOrderStatusTransition } from './order-status.js'

type OrderUser = NonNullable<Express.Request['user']>

async function notifyOrderEvent(order: OrderDocument) {
  const { _id: orderId, status } = order
  const eventId = `order:${orderId}:${status}`
  const recipientId = status === 'placed' || status === 'cancelled' ? order.producerId : order.cafeId

  try {
    await createNotification({ recipientId, eventId, type: `order_${status}`, orderId })
  } catch {
    // The order has already been saved. Keep the successful order response.
    console.error(`[notifications] Could not save notification for ${eventId}`)
  }
}

function objectId(id: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw ApiError.badRequest(`${label} is invalid`, `INVALID_${label.toUpperCase()}`)
  }

  return new Types.ObjectId(id)
}

/**
 * `producerId` and `cafeId` are User ids. Item names and prices are the
 * snapshots taken when the order was placed, not current product data.
 */
function serializeOrder(order: OrderDocument) {
  const data = order.toObject()
  return {
    id: String(data._id),
    cafeId: String(data.cafeId),
    producerId: String(data.producerId),
    items: data.items.map((item) => ({
      productId: String(item.productId),
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
    totalAmount: data.totalAmount,
    address: data.address,
    payment: data.payment,
    deliveryAt: data.deliveryAt ? data.deliveryAt.toISOString() : null,
    note: data.note ?? null,
    status: data.status,
    createdAt: data.createdAt.toISOString(),
    updatedAt: data.updatedAt.toISOString(),
  }
}

/**
 * Orders are visible only to their café and the producer's user account.
 * Non-participants get `404` rather than `403` so order ids do not leak.
 */
function assertCanAccessOrder(
  order: OrderDocument,
  user: OrderUser,
): void {
  if (user.role === 'cafe' && String(order.cafeId) === user.id) return
  if (user.role === 'producer' && String(order.producerId) === user.id) return

  throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND')
}

export async function createOrder(input: CreateOrderInput, user: OrderUser) {
  const cafeId = objectId(user.id, 'user_id')
  const productIds = input.items.map((item) => new Types.ObjectId(item.productId))
  const products = await Product.find({ _id: { $in: productIds } })
  const productsById = new Map(products.map((product) => [String(product._id), product]))

  if (productsById.size !== input.items.length) {
    throw ApiError.notFound('One or more products were not found', 'PRODUCT_NOT_FOUND')
  }

  for (const requestedItem of input.items) {
    const product = productsById.get(requestedItem.productId)
    if (!product || product.availability !== 'available') {
      throw ApiError.conflict(
        'One or more products are unavailable',
        'PRODUCT_UNAVAILABLE',
      )
    }

    if (requestedItem.quantity > product.quantity) {
      throw ApiError.conflict(
        'Requested quantity exceeds available product quantity',
        'INSUFFICIENT_PRODUCT_QUANTITY',
      )
    }
  }

  // Product.producerId is the producer's User id, so an order can only cover
  // one producer account unless the cart is split.
  const producerIds = [...new Set(products.map((product) => String(product.producerId)))]
  if (producerIds.length !== 1) {
    throw ApiError.badRequest(
      'All items in an order must belong to the same producer',
      'MULTIPLE_PRODUCERS_NOT_SUPPORTED',
    )
  }

  const producerId = producerIds[0]
  const approvedProducer = await Producer.findOne({
    ownerId: producerId,
    status: 'approved',
  })
  if (!approvedProducer) {
    throw ApiError.conflict(
      'Products from an approved producer are required',
      'PRODUCER_NOT_APPROVED',
    )
  }

  const items = input.items.map(({ productId, quantity }) => {
    const product = productsById.get(productId)
    if (!product) {
      throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND')
    }

    return {
      productId: product._id,
      productName: product.name,
      quantity,
      unitPrice: product.price,
    }
  })

  const order = await Order.create({
    cafeId,
    producerId: new Types.ObjectId(producerId),
    items,
    address: input.address,
    payment: input.payment,
    ...(input.deliveryAt ? { deliveryAt: input.deliveryAt } : {}),
    ...(input.note ? { note: input.note } : {}),
  })

  await notifyOrderEvent(order)
  return serializeOrder(order)
}

export async function listOrders(user: OrderUser, query: ListOrdersQuery) {
  const filter: QueryFilter<OrderDocument> = {}

  if (user.role === 'cafe') {
    filter.cafeId = objectId(user.id, 'user_id')
  } else if (user.role === 'producer') {
    filter.producerId = objectId(user.id, 'user_id')
  } else {
    throw ApiError.forbidden('Only cafés and producers can view orders')
  }

  const skip = (query.page - 1) * query.limit
  const [total, orders] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
  ])

  return {
    data: orders.map(serializeOrder),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  }
}

export async function getOrder(orderId: string, user: OrderUser) {
  const id = objectId(orderId, 'order_id')
  const order = await Order.findById(id)
  if (!order) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND')

  assertCanAccessOrder(order, user)
  return serializeOrder(order)
}

export async function transitionOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  user: OrderUser,
) {
  const id = objectId(orderId, 'order_id')
  const order = await Order.findById(id)
  if (!order) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND')

  assertCanAccessOrder(order, user)

  const canProducerUpdate = user.role === 'producer' && nextStatus !== 'cancelled'
  const canCafeCancel = user.role === 'cafe' && nextStatus === 'cancelled'
  if (!canProducerUpdate && !canCafeCancel) {
    throw ApiError.forbidden(
      'Only the producer can update order status; cafés may cancel placed orders',
      'ORDER_STATUS_FORBIDDEN',
    )
  }

  assertOrderStatusTransition(order.status, nextStatus)

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status: nextStatus, ...(nextStatus === 'completed' ? { completedAt: new Date() } : {}) } },
    { new: true, runValidators: true },
  )

  if (!updatedOrder) {
    throw ApiError.conflict(
      'Order status changed before this update was applied',
      'ORDER_STATUS_CONFLICT',
    )
  }

  await notifyOrderEvent(updatedOrder)
  return serializeOrder(updatedOrder)
}
