import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { orderStatuses } from './Order.js'

export const notificationTypes = [
  ...orderStatuses.map((status) => `order_${status}` as const),
  'verification_submitted',
  'verification_approved',
  'verification_rejected',
] as const

export type NotificationType = (typeof notificationTypes)[number]

const notificationSchema = new Schema(
  {
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: notificationTypes, required: true },
    // The producer of the event supplies the same identifier on every retry.
    eventId: { type: String, required: true, trim: true, maxlength: 200 },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    // The Mongoose ref can be added once the verification model is agreed.
    verificationApplicationId: { type: Schema.Types.ObjectId },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

notificationSchema.pre('validate', function () {
  if (!this.type) return

  const isOrder = this.type.startsWith('order_')
  const requiredLink = isOrder ? 'orderId' : 'verificationApplicationId'
  const unrelatedLink = isOrder ? 'verificationApplicationId' : 'orderId'

  if (!this[requiredLink]) {
    this.invalidate(requiredLink, 'The related record is required for this notification type')
  }
  if (this[unrelatedLink]) {
    this.invalidate(unrelatedLink, 'This reference does not match the notification type')
  }
})

notificationSchema.index({ recipientId: 1, createdAt: -1, _id: -1 })
notificationSchema.index({ recipientId: 1, readAt: 1 })
notificationSchema.index({ recipientId: 1, eventId: 1 }, { unique: true })

export type NotificationDocument = HydratedDocument<InferSchemaType<typeof notificationSchema>>

export const Notification = model('Notification', notificationSchema)
