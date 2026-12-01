import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import { orderIdParamSchema } from './orders.schema.js'
import type {
  CreateOrderInput,
  ListOrdersQuery,
  UpdateOrderStatusInput,
} from './orders.schema.js'
import {
  createOrder,
  getOrder,
  listOrders,
  transitionOrderStatus,
} from './orders.service.js'

/**
 * The `validate` middleware has already parsed the request, so handlers read
 * the transformed values directly. Re-parsing would run the Zod transforms
 * twice (for example, turning `deliveryAt` into a Date and then failing the
 * ISO-string check).
 */
function getAuthenticatedUser(req: Express.Request) {
  if (!req.user) throw ApiError.unauthorized()
  return req.user
}

export const postOrder: RequestHandler = async (req, res, next) => {
  try {
    const data = await createOrder(
      req.body as CreateOrderInput,
      getAuthenticatedUser(req),
    )
    res.status(201).json({ data })
  } catch (error) {
    next(error)
  }
}

export const getOrders: RequestHandler = async (req, res, next) => {
  try {
    const data = await listOrders(
      getAuthenticatedUser(req),
      req.query as unknown as ListOrdersQuery,
    )
    res.json(data)
  } catch (error) {
    next(error)
  }
}

export const getOrderById: RequestHandler = async (req, res, next) => {
  try {
    const { orderId } = orderIdParamSchema.parse(req.params)
    const data = await getOrder(orderId, getAuthenticatedUser(req))
    res.json({ data })
  } catch (error) {
    next(error)
  }
}

export const patchOrderStatus: RequestHandler = async (req, res, next) => {
  try {
    const { orderId } = orderIdParamSchema.parse(req.params)
    const { status } = req.body as UpdateOrderStatusInput
    const data = await transitionOrderStatus(
      orderId,
      status,
      getAuthenticatedUser(req),
    )
    res.json({ data })
  } catch (error) {
    next(error)
  }
}
