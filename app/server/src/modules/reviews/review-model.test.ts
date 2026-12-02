import assert from 'node:assert/strict'
import test from 'node:test'
import { Error as MongooseError, Types } from 'mongoose'
import { Review } from '../../models/Review.js'

const orderId = new Types.ObjectId()
const cafeId = new Types.ObjectId()
const productIds = [new Types.ObjectId(), new Types.ObjectId()]

function createReview(overrides: Record<string, unknown> = {}) {
  return new Review({
    orderId,
    productIds,
    cafeId,
    rating: 5,
    ...overrides,
  })
}

async function assertInvalidReview(
  review: ReturnType<typeof createReview>,
  paths: string[],
) {
  await assert.rejects(review.validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError)
    for (const path of paths) assert.ok(error.errors[path])
    return true
  })
}

test('accepts one order-level review for multiple products and trims its comment', async () => {
  const review = createReview({ comment: '  Great order.  ' })

  await review.validate()
  assert.deepEqual(review.productIds, productIds)
  assert.equal(review.comment, 'Great order.')
  assert.equal(Review.schema.options.timestamps, true)
})

test('requires order, cafe, products and a rating', async () => {
  await assertInvalidReview(createReview({
    orderId: undefined,
    cafeId: undefined,
    productIds: undefined,
    rating: undefined,
  }), ['orderId', 'cafeId', 'productIds', 'rating'])
})

test('accepts integer ratings from 1 through 5 only', async () => {
  for (const rating of [1, 5]) {
    await createReview({ rating }).validate()
  }

  for (const rating of [0, 6, 2.5]) {
    await assertInvalidReview(createReview({ rating }), ['rating'])
  }
})

test('rejects duplicate products and comments over 1000 characters', async () => {
  await assertInvalidReview(createReview({
    productIds: [productIds[0], productIds[0]],
  }), ['productIds'])
  await assertInvalidReview(
    createReview({ comment: 'x'.repeat(1001) }),
    ['comment'],
  )
})

test('declares a unique database index on orderId', () => {
  const orderIdIndex = Review.schema.indexes().find(
    ([keys]) => keys.orderId === 1,
  )

  assert.equal(orderIdIndex?.[1].unique, true)
})
