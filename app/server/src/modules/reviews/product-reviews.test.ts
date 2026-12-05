import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Producer } from '../../models/Producer.js'
import { Product } from '../../models/Product.js'
import { Review, type ReviewDocument } from '../../models/Review.js'
import {
  listProductReviewsQuerySchema,
  type ListProductReviewsQuery,
} from './reviews.schema.js'
import { listProductReviews } from './reviews.service.js'

const productId = new Types.ObjectId('507f1f77bcf86cd799439012')
const cafeId = new Types.ObjectId('507f1f77bcf86cd799439020')
const reviewId = new Types.ObjectId('507f1f77bcf86cd799439099')
const createdAt = new Date('2026-12-01T12:00:00.000Z')

function fakeProduct(overrides: Record<string, unknown> = {}) {
  return new Product({
    _id: productId,
    producerId: new Types.ObjectId('507f1f77bcf86cd799439030'),
    name: { en: 'Cookies', ar: 'كوكيز' },
    description: { en: '', ar: '' },
    category: 'sweets',
    price: 20,
    quantity: 10,
    availability: 'available',
    ...overrides,
  })
}

function fakeReview(overrides: Record<string, unknown> = {}): ReviewDocument {
  const review = new Review({
    _id: reviewId,
    orderId: new Types.ObjectId('507f1f77bcf86cd799439040'),
    productIds: [productId],
    cafeId,
    rating: 5,
    comment: 'Great cookies',
    ...overrides,
  })
  review.createdAt = createdAt
  review.updatedAt = createdAt
  return review
}

type ReviewQueryStub = {
  select: (fields: string) => ReviewQueryStub
  sort: (sort: Record<string, 1 | -1>) => ReviewQueryStub
  skip: (count: number) => ReviewQueryStub
  limit: (count: number) => ReviewQueryStub
  lean: () => Promise<ReviewDocument[]>
}

type ReviewModelStub = {
  countDocuments: (filter: unknown) => Promise<number>
  find: (filter: unknown) => ReviewQueryStub
}

type ProductModelStub = {
  findById: (id: unknown) => Promise<ReturnType<typeof fakeProduct> | null>
}

type ProducerModelStub = {
  exists: (filter: unknown) => Promise<{ _id: Types.ObjectId } | null>
}

const originalProducerExists = Producer.exists

// `getVisibleProduct` checks that the product's producer is approved. Stub that
// lookup so these tests stay hermetic instead of needing a MongoDB connection.
before(() => {
  ;(Producer as unknown as ProducerModelStub).exists = async () => ({ _id: productId })
})

after(() => {
  Producer.exists = originalProducerExists
})

const anonymousQuery: ListProductReviewsQuery = { page: 1, limit: 12 }

test('uses the shared pagination defaults, maximum and validation', () => {
  assert.deepEqual(listProductReviewsQuerySchema.parse({}), {
    page: 1,
    limit: 12,
  })
  assert.deepEqual(listProductReviewsQuerySchema.parse({ page: '2', limit: '100' }), {
    page: 2,
    limit: 50,
  })
  assert.equal(listProductReviewsQuerySchema.safeParse({ page: '0' }).success, false)
  assert.equal(listProductReviewsQuerySchema.safeParse({ limit: '1.5' }).success, false)
  assert.equal(listProductReviewsQuerySchema.safeParse({ limit: 'invalid' }).success, false)
})

test('returns paginated reviews newest-first with only public reviewer data', async () => {
  const productModel = Product as unknown as ProductModelStub
  const reviewModel = Review as unknown as ReviewModelStub
  const originalProductFindById = productModel.findById
  const originalCountDocuments = reviewModel.countDocuments
  const originalFind = reviewModel.find
  const queryCalls: {
    filter?: unknown
    fields?: string
    sort?: Record<string, 1 | -1>
    skip?: number
    limit?: number
  } = {}
  const row = fakeReview()

  productModel.findById = async () => fakeProduct()
  reviewModel.countDocuments = async (filter) => {
    queryCalls.filter = filter
    return 17
  }
  reviewModel.find = (filter) => {
    queryCalls.filter = filter
    const query: ReviewQueryStub = {
      select(fields) {
        queryCalls.fields = fields
        return query
      },
      sort(sort) {
        queryCalls.sort = sort
        return query
      },
      skip(count) {
        queryCalls.skip = count
        return query
      },
      limit(count) {
        queryCalls.limit = count
        return query
      },
      lean: async () => [row],
    }
    return query
  }

  try {
    const result = await listProductReviews(
      String(productId),
      { page: 2, limit: 5 },
    )

    assert.deepEqual(queryCalls.filter, { productIds: productId })
    assert.equal(queryCalls.fields, '_id cafeId rating comment createdAt')
    assert.deepEqual(queryCalls.sort, { createdAt: -1, _id: -1 })
    assert.equal(queryCalls.skip, 5)
    assert.equal(queryCalls.limit, 5)
    assert.deepEqual(result, {
      data: [{
        id: String(reviewId),
        cafeId: String(cafeId),
        rating: 5,
        comment: 'Great cookies',
        createdAt: createdAt.toISOString(),
      }],
      meta: { page: 2, limit: 5, total: 17, totalPages: 4 },
    })
    assert.equal(JSON.stringify(result).includes('orderId'), false)
    assert.equal(JSON.stringify(result).includes('updatedAt'), false)
  } finally {
    productModel.findById = originalProductFindById
    reviewModel.countDocuments = originalCountDocuments
    reviewModel.find = originalFind
  }
})

test('returns an empty collection and zero pages when a product has no reviews', async () => {
  const productModel = Product as unknown as ProductModelStub
  const reviewModel = Review as unknown as ReviewModelStub
  const originalProductFindById = productModel.findById
  const originalCountDocuments = reviewModel.countDocuments
  const originalFind = reviewModel.find

  productModel.findById = async () => fakeProduct()
  reviewModel.countDocuments = async () => 0
  reviewModel.find = () => ({
    select: function () { return this },
    sort: function () { return this },
    skip: function () { return this },
    limit: function () { return this },
    lean: async () => [],
  })

  try {
    assert.deepEqual(
      await listProductReviews(String(productId), anonymousQuery),
      {
        data: [],
        meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
      },
    )
  } finally {
    productModel.findById = originalProductFindById
    reviewModel.countDocuments = originalCountDocuments
    reviewModel.find = originalFind
  }
})

test('rejects invalid or missing products and follows product visibility rules', async () => {
  const productModel = Product as unknown as ProductModelStub
  const originalProductFindById = productModel.findById

  try {
    await assert.rejects(
      listProductReviews('not-an-object-id', anonymousQuery),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 400 &&
        error.code === 'INVALID_PRODUCT_ID',
    )

    productModel.findById = async () => null
    await assert.rejects(
      listProductReviews(String(productId), anonymousQuery),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'PRODUCT_NOT_FOUND',
    )

    productModel.findById = async () => fakeProduct({ availability: 'unavailable' })
    await assert.rejects(
      listProductReviews(String(productId), anonymousQuery),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'PRODUCT_NOT_FOUND',
    )
  } finally {
    productModel.findById = originalProductFindById
  }
})

test('propagates database failures for the shared error handler', async () => {
  const productModel = Product as unknown as ProductModelStub
  const reviewModel = Review as unknown as ReviewModelStub
  const originalProductFindById = productModel.findById
  const originalCountDocuments = reviewModel.countDocuments
  const originalFind = reviewModel.find

  productModel.findById = async () => fakeProduct()
  reviewModel.countDocuments = async () => {
    throw new Error('database unavailable')
  }
  reviewModel.find = () => ({
    select: function () { return this },
    sort: function () { return this },
    skip: function () { return this },
    limit: function () { return this },
    lean: async () => {
      throw new Error('database unavailable')
    },
  })

  try {
    await assert.rejects(
      listProductReviews(String(productId), anonymousQuery),
      (error: unknown) =>
        error instanceof Error && error.message === 'database unavailable',
    )
  } finally {
    productModel.findById = originalProductFindById
    reviewModel.countDocuments = originalCountDocuments
    reviewModel.find = originalFind
  }
})
