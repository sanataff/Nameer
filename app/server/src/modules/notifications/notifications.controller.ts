import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import type { ListNotificationsQuery } from './notifications.schema.js'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from './notifications.service.js'

export const getNotifications: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const result = await listNotifications(req.user.id, req.query as unknown as ListNotificationsQuery)
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const patchNotificationRead: RequestHandler<{ notificationId: string }> = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const data = await markNotificationRead(req.user.id, req.params.notificationId)
    res.json({ data })
  } catch (error) {
    next(error)
  }
}

export const patchAllNotificationsRead: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const data = await markAllNotificationsRead(req.user.id)
    res.json({ data })
  } catch (error) {
    next(error)
  }
}
