import { Router } from 'express'
import { requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { getNotifications } from './notifications.controller.js'
import { listNotificationsQuerySchema } from './notifications.schema.js'

export const notificationsRouter = Router()

notificationsRouter.get('/', requireUser, validate({ query: listNotificationsQuerySchema }), getNotifications)
