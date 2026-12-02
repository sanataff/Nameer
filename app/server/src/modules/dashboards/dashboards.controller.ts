import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import { loadAdminDashboard, loadCafeDashboard, loadProducerDashboard } from './dashboards.service.js'

export const getProducerDashboard: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const data = await loadProducerDashboard(req.user.id)
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (error) {
    next(error)
  }
}

export const getCafeDashboard: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const data = await loadCafeDashboard(req.user.id)
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (error) {
    next(error)
  }
}

export const getAdminDashboard: RequestHandler = async (_req, res, next) => {
  try {
    const data = await loadAdminDashboard()
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (error) {
    next(error)
  }
}
