import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { localizedTextSchema } from './LocalizedText.js'

export const ORDER_PAYMENT_METHODS = ['mada', 'cash'] as const
export type OrderPaymentMethod = (typeof ORDER_PAYMENT_METHODS)[number]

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
    // The producer's User account, matching Product.producerId. Producer
    // profiles are linked to users through Producer.ownerId.
    producerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: { validator: (items: unknown[]) => items.length > 0, message: 'An order needs at least one item' },
    },
    totalAmount: { type: Number, min: 0, default: 0, required: true },
    // Delivery details collected by the checkout screen.
    address: { type: String, required: true, trim: true, maxlength: 300 },
    payment: { type: String, enum: [...ORDER_PAYMENT_METHODS], required: true },
    // Optional: the checkout screen does not collect a delivery time or note.
    deliveryAt: { type: Date },
    completedAt: { type: Date },
    note: { type: localizedTextSchema },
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
orderSchema.index({ producerId: 1, status: 1, completedAt: 1 })

export type OrderDocument = HydratedDocument<InferSchemaType<typeof orderSchema>>

export const Order = model('Order', orderSchema)
