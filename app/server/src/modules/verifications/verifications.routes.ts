import { Router } from 'express'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { getVerificationDetail, getVerifications, postVerification } from './verifications.controller.js'
import {
  listVerificationsQuerySchema,
  submitVerificationBodySchema,
  verificationApplicationIdParamSchema,
} from './verifications.schema.js'

export const producerVerificationRouter = Router()
export const adminVerificationsRouter = Router()

adminVerificationsRouter.get(
  '/',
  requireUser,
  requireRole('admin'),
  validate({ query: listVerificationsQuerySchema }),
  getVerifications,
)

adminVerificationsRouter.get(
  '/:applicationId',
  requireUser,
  requireRole('admin'),
  validate({ params: verificationApplicationIdParamSchema }),
  getVerificationDetail,
)

producerVerificationRouter.post(
  '/verification',
  requireUser,
  requireRole('producer'),
  validate({ body: submitVerificationBodySchema }),
  postVerification,
)
