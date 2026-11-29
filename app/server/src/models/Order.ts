import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { localizedTextSchema } from './LocalizedText.js'

export const orderStatuses = [
  'placed',
  'accepted',
  'rejected',
  'preparing',
  'ready',
  'completed',
  'cancelled',
] as const

export type OrderStatus = (typeof orderStatuses)[number]

const orderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: localizedTextSchema, required: true },
    quantity: {
      type: Number,
      min: 1,
      required: true,
      validate: { validator: Number.isInteger, message: 'Quantity must be an integer' },
    },
    unitPrice: { type: Number, min: 0, required: true },
  },
  { _id: false },
)

const orderSchema = new Schema(
  {
    cafeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    producerId: { type: Schema.Types.ObjectId, ref: 'Producer', required: true },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: { validator: (items: unknown[]) => items.length > 0, message: 'An order needs at least one item' },
    },
    totalAmount: { type: Number, min: 0, default: 0, required: true },
    deliveryAt: { type: Date, required: true },
    note: { type: localizedTextSchema, required: true },
    status: { type: String, enum: orderStatuses, default: 'placed', required: true },
  },
  { timestamps: true },
)

orderSchema.pre('validate', function () {
  this.totalAmount = this.items.reduce(
    (total, item) => total + item.quantity * item.unitPrice,
    0,
  )
})

orderSchema.index({ cafeId: 1, createdAt: -1 })
orderSchema.index({ producerId: 1, createdAt: -1 })

export type OrderDocument = HydratedDocument<InferSchemaType<typeof orderSchema>>

export const Order = model('Order', orderSchema)
