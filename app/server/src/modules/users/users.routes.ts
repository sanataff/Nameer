import { Router } from 'express'
import { requireUser } from '../../middleware/auth.js'
import { getMe } from './users.controller.js'

export const usersRouter = Router()

usersRouter.get('/me', requireUser, getMe)
