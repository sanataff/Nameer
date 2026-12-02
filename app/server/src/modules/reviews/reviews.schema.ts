import { z } from 'zod'
import { paginationQuery } from '../catalog/list-query.js'

export const createReviewSchema = z.strictObject({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
})

export const listProductReviewsQuerySchema = z.object(paginationQuery).strict()

export type CreateReviewInput = z.infer<typeof createReviewSchema>
export type ListProductReviewsQuery = z.infer<typeof listProductReviewsQuerySchema>
