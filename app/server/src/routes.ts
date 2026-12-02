import { Router } from 'express'
import { healthRouter } from './modules/health/health.routes.js'
import { productsRouter } from './modules/catalog/products.routes.js'
import { producersRouter } from './modules/catalog/producers.routes.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { productRouter } from './modules/products/product.routes.js'
import { usersRouter } from './modules/users/users.routes.js'
import { ordersRouter } from './modules/orders/orders.routes.js'

/**
 * The single place where feature routers are mounted.
 *
 * app.ts will only do:
 *   app.use('/api', apiRouter)
 *
 * so this file controls the real public URLs. Adding a feature should mean
 * editing this file and nothing inside app.ts.
 */
export const apiRouter = Router()

const v1 = Router()
v1.use('/health', healthRouter)
v1.use('/products', productsRouter)
v1.use('/products', productRouter)
v1.use('/producers', producersRouter)
v1.use('/auth', authRouter)
v1.use('/users', usersRouter)
v1.use('/orders', ordersRouter)
apiRouter.use('/v1', v1)
