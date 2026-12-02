import { Types } from 'mongoose'
import { z } from 'zod'
import { ORDER_PAYMENT_METHODS, orderStatuses } from '../../models/Order.js'

const objectIdSchema = z.string().refine(Types.ObjectId.isValid, {
  message: 'Must be a valid MongoDB ObjectId',
})

/**
 * Both languages are required when a note is supplied, so the client cannot
 * send a half-translated note. The whole field is optional: the checkout
 * screen does not collect one.
 */
const localizedNoteSchema = z.strictObject({
  en: z.string().trim().max(1000),
  ar: z.string().trim().max(1000),
})

export const createOrderSchema = z.strictObject({
  items: z.array(z.strictObject({
    productId: objectIdSchema,
    quantity: z.number().int().positive(),
  })).min(1).max(100).refine(
    (items) => new Set(items.map((item) => item.productId)).size === items.length,
    'Each product may appear only once',
  ),
  // Collected by the checkout screen (see checkout-types.ts).
  address: z.string().trim().min(1).max(300),
  payment: z.enum(ORDER_PAYMENT_METHODS),
  deliveryAt: z.iso.datetime().transform((value) => new Date(value)).optional(),
  note: localizedNoteSchema.optional(),
})

export const updateOrderStatusSchema = z.strictObject({
  status: z.enum(orderStatuses),
})

export const orderIdParamSchema = z.strictObject({
  orderId: objectIdSchema,
})

export const listOrdersQuerySchema = z.strictObject({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(12),
})

export type CreateOrderInput = z.infer<typeof createOrderSchema>
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>
