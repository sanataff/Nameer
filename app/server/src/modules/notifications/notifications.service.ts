import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Notification } from '../../models/Notification.js'
import type { ListNotificationsQuery } from './notifications.schema.js'

export async function listNotifications(userId: string, { page, limit }: ListNotificationsQuery) {
  if (!Types.ObjectId.isValid(userId)) {
    throw ApiError.badRequest('user_id is invalid', 'INVALID_USER_ID')
  }

  const filter = { recipientId: new Types.ObjectId(userId) }
  const skip = (page - 1) * limit
  const total = await Notification.countDocuments(filter)
  const notifications = skip < total
    ? await Notification.find(filter)
      .select('_id type orderId verificationApplicationId createdAt readAt')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
    : []

  return {
    data: notifications.map((notification) => ({
      id: String(notification._id),
      type: notification.type,
      orderId: notification.orderId?.toString() ?? null,
      verificationApplicationId: notification.verificationApplicationId?.toString() ?? null,
      createdAt: notification.createdAt.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
    })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}
