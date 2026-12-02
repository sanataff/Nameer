import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Notification, type NotificationDocument, type NotificationType } from '../../models/Notification.js'
import type { ListNotificationsQuery } from './notifications.schema.js'

type CreateNotificationInput = {
  recipientId: Types.ObjectId
  eventId: string
} & (
  | { type: Extract<NotificationType, `order_${string}`>; orderId: Types.ObjectId }
  | { type: Extract<NotificationType, `verification_${string}`>; verificationApplicationId: Types.ObjectId }
)

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  try {
    await Notification.create(input)
  } catch (error) {
    // A retried event can race with an existing insert. The compound index
    // identifies that case without touching the existing notification.
    const { code, keyPattern } = (error ?? {}) as {
      code?: number
      keyPattern?: { recipientId?: number; eventId?: number }
    }
    if (code === 11000 && keyPattern?.recipientId === 1 && keyPattern.eventId === 1) return

    throw error
  }
}

const notificationProjection = '_id type orderId verificationApplicationId createdAt readAt'

type NotificationResponseFields = Pick<
  NotificationDocument,
  '_id' | 'type' | 'orderId' | 'verificationApplicationId' | 'createdAt' | 'readAt'
>

function serializeNotification(notification: NotificationResponseFields) {
  return {
    id: String(notification._id),
    type: notification.type,
    orderId: notification.orderId?.toString() ?? null,
    verificationApplicationId: notification.verificationApplicationId?.toString() ?? null,
    createdAt: notification.createdAt.toISOString(),
    readAt: notification.readAt?.toISOString() ?? null,
  }
}

function getRecipientId(userId: string) {
  if (!Types.ObjectId.isValid(userId)) {
    throw ApiError.badRequest('user_id is invalid', 'INVALID_USER_ID')
  }

  return new Types.ObjectId(userId)
}

export async function listNotifications(userId: string, { page, limit }: ListNotificationsQuery) {
  const filter = { recipientId: getRecipientId(userId) }
  const skip = (page - 1) * limit
  const total = await Notification.countDocuments(filter)
  const notifications = skip < total
    ? await Notification.find(filter)
      .select(notificationProjection)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
    : []

  return {
    data: notifications.map(serializeNotification),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const filter = { _id: new Types.ObjectId(notificationId), recipientId: getRecipientId(userId) }
  // Only an unread record can be updated, so concurrent requests preserve the first timestamp.
  const updated = await Notification.findOneAndUpdate(
    { ...filter, readAt: null },
    { $set: { readAt: new Date() } },
    { returnDocument: 'after' },
  ).select(notificationProjection).lean()

  const notification = updated ?? await Notification.findOne(filter).select(notificationProjection).lean()
  if (!notification) throw ApiError.notFound('Notification not found', 'NOTIFICATION_NOT_FOUND')

  return serializeNotification(notification)
}

export async function markAllNotificationsRead(userId: string) {
  const result = await Notification.updateMany(
    { recipientId: getRecipientId(userId), readAt: null },
    { $set: { readAt: new Date() } },
  )

  return { updatedCount: result.modifiedCount }
}
