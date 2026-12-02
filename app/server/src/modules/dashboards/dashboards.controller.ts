import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import { loadProducerDashboard } from './dashboards.service.js'

export const getProducerDashboard: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const data = await loadProducerDashboard(req.user.id)
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (error) {
    next(error)
  }
}
