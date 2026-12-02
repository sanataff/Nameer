import { Router } from 'express'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { getVerifications, postVerification } from './verifications.controller.js'
import { listVerificationsQuerySchema, submitVerificationBodySchema } from './verifications.schema.js'

export const producerVerificationRouter = Router()
export const adminVerificationsRouter = Router()

adminVerificationsRouter.get(
  '/',
  requireUser,
  requireRole('admin'),
  validate({ query: listVerificationsQuerySchema }),
  getVerifications,
)

producerVerificationRouter.post(
  '/verification',
  requireUser,
  requireRole('producer'),
  validate({ body: submitVerificationBodySchema }),
  postVerification,
)
