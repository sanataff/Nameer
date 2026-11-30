import { Router } from 'express'
import { requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { getMe, patchMe } from './users.controller.js'
import { updateMeSchema } from './users.schema.js'

export const usersRouter = Router()

usersRouter.get('/me', requireUser, getMe)
usersRouter.patch('/me', requireUser, validate({ body: updateMeSchema }), patchMe)
