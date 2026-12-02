import { Router } from 'express'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { getProducerDashboard } from './dashboards.controller.js'

export const dashboardsRouter = Router()

dashboardsRouter.get('/producer', requireUser, requireRole('producer'), getProducerDashboard)
