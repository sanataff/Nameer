import { z } from 'zod'
import { Types } from 'mongoose'
import {
  PRODUCT_AVAILABILITIES,
  PRODUCT_CATEGORIES,
} from '../../models/Product.js'
import { paginationQuery } from '../catalog/list-query.js'

export const localizedNameSchema = z.object({
  en: z.string().trim().min(1).max(80),
  ar: z.string().trim().min(1).max(80),
}).strict()

export const localizedDescriptionSchema = z.object({
  en: z.string().trim().max(2000).default(''),
  ar: z.string().trim().max(2000).default(''),
}).strict()

export const createProductSchema = z.object({
  name: localizedNameSchema,
  description: localizedDescriptionSchema,
  category: z.enum(PRODUCT_CATEGORIES),
  price: z.number().finite().positive(),
  quantity: z.number().int().nonnegative(),
  availability: z.enum(PRODUCT_AVAILABILITIES),
}).strict()

export const updateProductSchema = z.object({
  name: localizedNameSchema.optional(),
  description: localizedDescriptionSchema.optional(),
  category: z.enum(PRODUCT_CATEGORIES).optional(),
  price: z.number().finite().positive().optional(),
  quantity: z.number().int().nonnegative().optional(),
  availability: z.enum(PRODUCT_AVAILABILITIES).optional(),
}).strict().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'At least one product field must be provided' },
)

export const productIdParamSchema = z.object({
  productId: z.string().refine(
    (value) => Types.ObjectId.isValid(value),
    { message: 'productId must be a valid MongoDB ObjectId' },
  ),
}).strict()

export const listOwnProductsQuerySchema = z.object(paginationQuery)

export type CreateProductInput = z.infer<typeof createProductSchema>
export type UpdateProductInput = z.infer<typeof updateProductSchema>
