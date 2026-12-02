import { Router } from 'express'
import {
  optionalUser,
  requireRole,
  requireUser,
} from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import {
  createProductHandler,
  deleteProductHandler,
  getProductHandler,
  listMyProductsHandler,
  updateProductHandler,
} from './product.controller.js'
import { getProductReviewsHandler } from '../reviews/reviews.controller.js'
import { listProductReviewsQuerySchema } from '../reviews/reviews.schema.js'
import {
  createProductSchema,
  listOwnProductsQuerySchema,
  productIdParamSchema,
  updateProductSchema,
} from './product.schema.js'

export const productRouter = Router()

// Keep `/me` before `/:productId`; otherwise Express treats "me" as an ID.
productRouter.get(
  '/me',
  (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  },
  requireUser,
  requireRole('producer'),
  validate({ query: listOwnProductsQuerySchema }),
  listMyProductsHandler,
)

productRouter.post(
  '/',
  requireUser,
  requireRole('producer'),
  validate({ body: createProductSchema }),
  createProductHandler,
)

productRouter.get(
  '/:productId/reviews',
  optionalUser,
  validate({
    params: productIdParamSchema,
    query: listProductReviewsQuerySchema,
  }),
  getProductReviewsHandler,
)

productRouter.get(
  '/:productId',
  optionalUser,
  validate({ params: productIdParamSchema }),
  getProductHandler,
)

productRouter.patch(
  '/:productId',
  requireUser,
  requireRole('producer'),
  validate({
    params: productIdParamSchema,
    body: updateProductSchema,
  }),
  updateProductHandler,
)

productRouter.delete(
  '/:productId',
  requireUser,
  requireRole('producer'),
  validate({ params: productIdParamSchema }),
  deleteProductHandler,
)
