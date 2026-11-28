import { Router } from 'express'
import { requireClerk, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { me, onboard } from './auth.controller.js'
import { onboardingSchema } from './auth.schema.js'

export const authRouter = Router()

authRouter.post(
  '/onboarding',
  requireClerk,
  validate({ body: onboardingSchema }),
  onboard,
)

authRouter.get('/me', requireUser, me)
