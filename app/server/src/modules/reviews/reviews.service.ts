import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Order } from '../../models/Order.js'
import { Review, type ReviewDocument } from '../../models/Review.js'
import { getVisibleProduct, type ProductRequestUser } from '../products/product.service.js'
import type { CreateReviewInput } from './reviews.schema.js'
import type { ListProductReviewsQuery } from './reviews.schema.js'

type ReviewUser = NonNullable<Express.Request['user']>

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  )
}

function serializeReview(review: ReviewDocument) {
  return {
    id: String(review._id),
    orderId: String(review.orderId),
    productIds: review.productIds.map(String),
    cafeId: String(review.cafeId),
    rating: review.rating,
    comment: review.comment ?? null,
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString(),
  }
}

export async function listProductReviews(
  productId: string,
  query: ListProductReviewsQuery,
  viewer?: ProductRequestUser,
) {
  const product = await getVisibleProduct(productId, viewer)
  const filter = { productIds: product._id }
  const skip = (query.page - 1) * query.limit
  const [total, reviews] = await Promise.all([
    Review.countDocuments(filter),
    Review.find(filter)
      .select('_id cafeId rating comment createdAt')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
  ])

  return {
    data: reviews.map((review) => ({
      id: String(review._id),
      cafeId: String(review.cafeId),
      rating: review.rating,
      comment: review.comment ?? null,
      createdAt: review.createdAt.toISOString(),
    })),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  }
}

export async function createOrderReview(
  orderId: string,
  input: CreateReviewInput,
  user: ReviewUser,
) {
  if (!Types.ObjectId.isValid(orderId)) {
    throw ApiError.badRequest('order_id is invalid', 'INVALID_ORDER_ID')
  }

  const orderObjectId = new Types.ObjectId(orderId)
  const order = await Order.findById(orderObjectId)
  if (!order) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND')

  if (String(order.cafeId) !== user.id) {
    throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND')
  }

  if (order.status !== 'completed') {
    throw ApiError.conflict(
      'Only completed orders can be reviewed',
      'ORDER_NOT_COMPLETED',
    )
  }

  if (await Review.exists({ orderId: order._id })) {
    throw ApiError.conflict('This order has already been reviewed', 'DUPLICATE_REVIEW')
  }

  try {
    const review = await Review.create({
      orderId: order._id,
      productIds: order.items.map((item) => item.productId),
      cafeId: order.cafeId,
      rating: input.rating,
      ...(input.comment !== undefined ? { comment: input.comment } : {}),
    })

    return serializeReview(review)
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw ApiError.conflict(
        'This order has already been reviewed',
        'DUPLICATE_REVIEW',
      )
    }

    throw error
  }
}
