import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Order, type OrderStatus } from '../../models/Order.js'
import { assertOrderStatusTransition } from './order-status.js'

export async function transitionOrderStatus(orderId: string, nextStatus: OrderStatus) {
  if (!Types.ObjectId.isValid(orderId)) {
    throw ApiError.badRequest('Order ID is invalid', 'INVALID_ORDER_ID')
  }

  const order = await Order.findById(orderId)
  if (!order) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND')

  assertOrderStatusTransition(order.status, nextStatus)

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status: nextStatus } },
    { new: true, runValidators: true },
  )

  if (!updatedOrder) {
    throw ApiError.conflict('Order status changed before this update was applied', 'ORDER_STATUS_CONFLICT')
  }

  return updatedOrder
}
