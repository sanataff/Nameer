import { Types } from 'mongoose'
import { z } from 'zod'
import { verificationDecisions, verificationReasonMaxLength, verificationStatuses } from '../../models/ProducerVerification.js'
import { producerVerificationDetailsSchema } from '../auth/auth.schema.js'
import { paginationQuery } from '../catalog/list-query.js'

export const submitVerificationSchema = producerVerificationDetailsSchema.strict()

export const submitVerificationBodySchema = z
  .union([submitVerificationSchema, z.strictObject({}).transform(() => undefined)])
  .optional()

export const listVerificationsQuerySchema = z.strictObject({
  ...paginationQuery,
  status: z.enum(verificationStatuses).optional(),
})

export type ListVerificationsQuery = z.infer<typeof listVerificationsQuerySchema>

export const verificationApplicationIdParamSchema = z.strictObject({
  applicationId: z.string().refine(Types.ObjectId.isValid, {
    message: 'Must be a valid MongoDB ObjectId',
  }),
})

export const reviewVerificationSchema = z.strictObject({
  status: z.enum(verificationDecisions),
  reason: z.string().trim().min(1).max(verificationReasonMaxLength),
})

export type ReviewVerificationInput = z.infer<typeof reviewVerificationSchema>
