import { Router } from 'express'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { getAdminDashboard, getCafeDashboard, getProducerDashboard } from './dashboards.controller.js'

export const dashboardsRouter = Router()

dashboardsRouter.get('/producer', requireUser, requireRole('producer'), getProducerDashboard)
dashboardsRouter.get('/cafe', requireUser, requireRole('cafe'), getCafeDashboard)
dashboardsRouter.get('/admin', requireUser, requireRole('admin'), getAdminDashboard)
