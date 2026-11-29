import { Router } from 'express'
import { requireClerk, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { completeProfile, me, onboard } from './auth.controller.js'
import { completeProfileSchema, onboardingSchema } from './auth.schema.js'

export const authRouter = Router()

authRouter.post(
  '/onboarding',
  requireClerk,
  validate({ body: onboardingSchema }),
  onboard,
)

authRouter.get('/me', requireUser, me)

authRouter.patch(
  '/profile',
  requireUser,
  validate({ body: completeProfileSchema }),
  completeProfile,
)
