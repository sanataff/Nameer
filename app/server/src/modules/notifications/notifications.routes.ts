import { Router } from 'express'
import { requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { getNotifications, patchNotificationRead } from './notifications.controller.js'
import { listNotificationsQuerySchema, notificationIdParamSchema } from './notifications.schema.js'

export const notificationsRouter = Router()

notificationsRouter.get('/', requireUser, validate({ query: listNotificationsQuerySchema }), getNotifications)
notificationsRouter.patch(
  '/:notificationId/read',
  requireUser,
  validate({ params: notificationIdParamSchema }),
  patchNotificationRead,
)
