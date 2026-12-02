import { Router } from 'express'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { postVerification } from './verifications.controller.js'
import { submitVerificationBodySchema } from './verifications.schema.js'

export const producerVerificationRouter = Router()

producerVerificationRouter.post(
  '/verification',
  requireUser,
  requireRole('producer'),
  validate({ body: submitVerificationBodySchema }),
  postVerification,
)
