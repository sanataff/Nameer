import { Router } from 'express'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import {
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
} from './orders.schema.js'
import {
  getOrderById,
  getOrders,
  patchOrderStatus,
  postOrder,
} from './orders.controller.js'
import { postOrderReview } from '../reviews/reviews.controller.js'
import { createReviewSchema } from '../reviews/reviews.schema.js'

export const ordersRouter = Router()

ordersRouter.post(
  '/',
  requireUser,
  requireRole('cafe'),
  validate({ body: createOrderSchema }),
  postOrder,
)

ordersRouter.get(
  '/',
  requireUser,
  requireRole('cafe', 'producer'),
  validate({ query: listOrdersQuerySchema }),
  getOrders,
)

ordersRouter.post(
  '/:orderId/review',
  requireUser,
  requireRole('cafe'),
  validate({ params: orderIdParamSchema, body: createReviewSchema }),
  postOrderReview,
)

ordersRouter.get(
  '/:orderId',
  requireUser,
  requireRole('cafe', 'producer'),
  validate({ params: orderIdParamSchema }),
  getOrderById,
)

ordersRouter.patch(
  '/:orderId/status',
  requireUser,
  requireRole('cafe', 'producer'),
  validate({ params: orderIdParamSchema, body: updateOrderStatusSchema }),
  patchOrderStatus,
)
