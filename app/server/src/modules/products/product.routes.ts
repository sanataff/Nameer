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
  updateProductHandler,
} from './product.controller.js'
import {
  createProductSchema,
  productIdParamSchema,
  updateProductSchema,
} from './product.schema.js'

export const productRouter = Router()

productRouter.post(
  '/',
  requireUser,
  requireRole('producer'),
  validate({ body: createProductSchema }),
  createProductHandler,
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
