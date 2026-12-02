import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import {
  listOwnProductsQuerySchema,
  type CreateProductInput,
  type UpdateProductInput,
} from './product.schema.js'
import {
  createProduct,
  deleteProduct,
  getProductById,
  listProductsForProducer,
  updateProduct,
} from './product.service.js'

export const listMyProductsHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Sign in required')
    }

    const { page, limit } = listOwnProductsQuerySchema.parse(req.query)
    const result = await listProductsForProducer(req.user, { page, limit })
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export const createProductHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Sign in required')
    }
    if (req.user.role !== 'producer') {
      throw ApiError.forbidden('Only producer accounts can create products')
    }

    const product = await createProduct(
      req.body as CreateProductInput,
      req.user,
    )

    res.status(201).json({ product })
  } catch (error) {
    next(error)
  }
}

export const getProductHandler: RequestHandler = async (req, res, next) => {
  try {
    const product = await getProductById(String(req.params.productId), req.user)
    res.json({ product })
  } catch (error) {
    next(error)
  }
}

export const updateProductHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Sign in required')
    }

    const product = await updateProduct(
      String(req.params.productId),
      req.body as UpdateProductInput,
      req.user,
    )

    res.json({ product })
  } catch (error) {
    next(error)
  }
}

export const deleteProductHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Sign in required')
    }

    const result = await deleteProduct(
      String(req.params.productId),
      req.user,
    )

    res.json(result)
  } catch (error) {
    next(error)
  }
}
