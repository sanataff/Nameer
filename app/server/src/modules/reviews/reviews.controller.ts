import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import { orderIdParamSchema } from '../orders/orders.schema.js'
import { productIdParamSchema } from '../products/product.schema.js'
import type {
  CreateReviewInput,
  ListProductReviewsQuery,
} from './reviews.schema.js'
import {
  createOrderReview,
  listProductReviews,
} from './reviews.service.js'

export const getProductReviewsHandler: RequestHandler = async (req, res, next) => {
  try {
    const { productId } = productIdParamSchema.parse(req.params)
    const data = await listProductReviews(
      productId,
      req.query as unknown as ListProductReviewsQuery,
      req.user,
    )
    res.json(data)
  } catch (error) {
    next(error)
  }
}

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
