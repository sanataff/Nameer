import { z } from 'zod'

const pageSchema = z.coerce.number().int().min(1).default(1)
const limitSchema = z.coerce
  .number()
  .int()
  .min(1)
  .transform((value) => Math.min(value, 50))
  .default(12)

export const paginationQuery = {
  page: pageSchema,
  limit: limitSchema,
}

export const listProductsQuery = z.object({
  ...paginationQuery,
  q: z.string().trim().optional().transform((value) => value || undefined),
  category: z.enum(['sweets', 'bakery', 'savory', 'beverages']).optional(),
  city: z.string().trim().optional().transform((value) => value || undefined),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'rating']).default('newest'),
})

export const listProducersQuery = z.object(paginationQuery)
