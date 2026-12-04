import { Router } from 'express'
import { healthRouter } from './modules/health/health.routes.js'
import { productsRouter } from './modules/catalog/products.routes.js'
import { producersRouter } from './modules/catalog/producers.routes.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { productRouter } from './modules/products/product.routes.js'
import { usersRouter } from './modules/users/users.routes.js'
import { adminUsersRouter } from './modules/users/admin-users.routes.js'
import { ordersRouter } from './modules/orders/orders.routes.js'
import { notificationsRouter } from './modules/notifications/notifications.routes.js'
import { adminVerificationsRouter } from './modules/verifications/verifications.routes.js'
import { dashboardsRouter } from './modules/dashboards/dashboards.routes.js'
import { businessRequestsRouter } from './modules/business-requests/business-requests.routes.js'

/**
 * The single place where feature routers are mounted.
 *
 * app.ts will only do:
 *   app.use('/api', apiRouter)
 *
 * so this file controls the real public URLs. Adding a feature should mean
 * editing this file and nothing inside app.ts.
 */
// TODO(F1.4): The producer profile endpoints live in `producersRouter`, which is
// already mounted at `/api/v1/producers` below — no new mount is needed here.
// Inside that router, register `/me/profile` before `/:producerId` so Express
// does not treat the literal "me" as a producer ID.
export const apiRouter = Router()

const v1 = Router()
v1.use('/health', healthRouter)
v1.use('/products', productsRouter)
v1.use('/product',productRouter )
v1.use('/producers', producersRouter)
v1.use('/auth', authRouter)
v1.use('/users', usersRouter)
v1.use('/admin/users', adminUsersRouter)
v1.use('/orders', ordersRouter)
v1.use('/notifications', notificationsRouter)
v1.use('/admin/verifications', adminVerificationsRouter)
v1.use('/dashboards', dashboardsRouter)
v1.use('/business-requests', businessRequestsRouter)
apiRouter.use('/v1', v1)
