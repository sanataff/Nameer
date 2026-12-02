import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import { orderIdParamSchema } from '../orders/orders.schema.js'
import type { CreateReviewInput } from './reviews.schema.js'
import { createOrderReview } from './reviews.service.js'

export const postOrderReview: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const { orderId } = orderIdParamSchema.parse(req.params)
    const data = await createOrderReview(
      orderId,
      req.body as CreateReviewInput,
      req.user,
    )
    res.status(201).json({ data })
  } catch (error) {
    next(error)
  }
}
