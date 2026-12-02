import { Types } from 'mongoose'
import { z } from 'zod'

export const listNotificationsQuerySchema = z.strictObject({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(12),
})

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>

export const notificationIdParamSchema = z.strictObject({
  notificationId: z.string().refine(Types.ObjectId.isValid, {
    message: 'Must be a valid MongoDB ObjectId',
  }),
})
