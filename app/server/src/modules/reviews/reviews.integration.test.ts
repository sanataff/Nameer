import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose, { Types } from 'mongoose'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { Order, type OrderStatus } from '../../models/Order.js'
import { Product } from '../../models/Product.js'
import { Review } from '../../models/Review.js'

type ApiBody = {
  data?: unknown
  meta?: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  error?: { code: string }
}

test(
  'F2.3 HTTP endpoints persist data in an isolated local MongoDB database',
  { skip: process.env.F2_3_INTEGRATION_TESTS !== '1' },
  async (t) => {
    const databaseName = `nameer_f2_3_test_${process.pid}_${Date.now()}`
    const mongoUri = `mongodb://127.0.0.1:27017/${databaseName}`
    process.env.NODE_ENV = 'test'
    process.env.MONGODB_URI = mongoUri

    let connected = false
    let server: Server | undefined

    try {
      const { app } = await import('../../app.js')
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
      connected = true
      await Promise.all([
        Order.init(),
        Product.init(),
        Review.createIndexes(),
      ])

      const listeningServer = app.listen(0, '127.0.0.1')
      server = listeningServer
      await new Promise<void>((resolve, reject) => {
        listeningServer.once('error', reject)
        listeningServer.once('listening', resolve)
      })

      const address = listeningServer.address() as AddressInfo
      const baseUrl = `http://127.0.0.1:${address.port}/api/v1`
      const producerId = new Types.ObjectId()
      const cafeId = new Types.ObjectId()
      const otherCafeId = new Types.ObjectId()
      const product = await Product.create({
        producerId,
        name: { en: 'Test cookies', ar: 'كوكيز اختبار' },
        description: { en: '', ar: '' },
        category: 'sweets',
        price: 20,
        quantity: 10,
        availability: 'available',
      })
      const secondProduct = await Product.create({
        producerId,
        name: { en: 'Test cake', ar: 'كيكة اختبار' },
        description: { en: '', ar: '' },
        category: 'bakery',
        price: 30,
        quantity: 5,
        availability: 'available',
      })
      const emptyProduct = await Product.create({
        producerId,
        name: { en: 'Unreviewed product', ar: 'منتج بلا مراجعات' },
        description: { en: '', ar: '' },
        category: 'sweets',
        price: 12,
        quantity: 2,
        availability: 'available',
      })
      const hiddenProduct = await Product.create({
        producerId,
        name: { en: 'Unavailable product', ar: 'منتج غير متاح' },
        description: { en: '', ar: '' },
        category: 'sweets',
        price: 15,
        quantity: 0,
        availability: 'unavailable',
      })

      async function createOrder(
        status: OrderStatus = 'completed',
        ownerId: Types.ObjectId = cafeId,
        productIds: Types.ObjectId[] = [product._id],
      ) {
        return Order.create({
          cafeId: ownerId,
          producerId,
          items: productIds.map((productId) => ({
            productId,
            productName: { en: 'Test product', ar: 'منتج اختبار' },
            quantity: 1,
            unitPrice: 20,
          })),
          address: 'Test address',
          payment: 'cash',
          status,
        })
      }

      async function request(
        path: string,
        init: RequestInit = {},
      ): Promise<{ response: Response; body: ApiBody }> {
        const response = await fetch(`${baseUrl}${path}`, init)
        return {
          response,
          body: await response.json() as ApiBody,
        }
      }

      const cafeHeaders = {
        'content-type': 'application/json',
        'x-mock-user-id': String(cafeId),
        'x-mock-role': 'cafe',
      }
      const postReview = (
        id: string,
        headers: RequestInit['headers'] = cafeHeaders,
        payload: Record<string, unknown> = { rating: 5 },
      ) =>
        request(`/orders/${id}/review`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        })

      await t.test('rejects unauthenticated, non-café, foreign-owner, invalid and incomplete requests', async () => {
        const order = await createOrder('completed', cafeId, [product._id, secondProduct._id])

        const unauthenticated = await postReview(String(order._id), {
          'content-type': 'application/json',
        })
        assert.equal(unauthenticated.response.status, 401)

        const producerRequest = await postReview(String(order._id), {
          'content-type': 'application/json',
          'x-mock-user-id': String(producerId),
          'x-mock-role': 'producer',
        })
        assert.equal(producerRequest.response.status, 403)

        const adminRequest = await postReview(String(order._id), {
          'content-type': 'application/json',
          'x-mock-user-id': String(new Types.ObjectId()),
          'x-mock-role': 'admin',
        })
        assert.equal(adminRequest.response.status, 403)

        const foreignOrder = await createOrder('completed', otherCafeId)
        const foreignRequest = await postReview(String(foreignOrder._id))
        assert.equal(foreignRequest.response.status, 404)
        assert.equal(foreignRequest.body.error?.code, 'ORDER_NOT_FOUND')

        const invalidId = await postReview('not-an-object-id')
        assert.equal(invalidId.response.status, 400)
        assert.equal(invalidId.body.error?.code, 'VALIDATION_ERROR')

        const invalidBody = await postReview(String(order._id), cafeHeaders, {
          rating: 6,
        })
        assert.equal(invalidBody.response.status, 400)

        const extraFields = await postReview(String(order._id), cafeHeaders, {
          rating: 5,
          cafeId: String(cafeId),
        })
        assert.equal(extraFields.response.status, 400)

        for (const status of [
          'placed',
          'accepted',
          'rejected',
          'preparing',
          'ready',
          'cancelled',
        ] as OrderStatus[]) {
          const incompleteOrder = await createOrder(status)
          const result = await postReview(String(incompleteOrder._id))
          assert.equal(result.response.status, 409, `${status} must not be reviewable`)
          assert.equal(result.body.error?.code, 'ORDER_NOT_COMPLETED')
        }
      })

      await t.test('persists successful order reviews and prevents concurrent duplicates', async () => {
        const order = await createOrder('completed', cafeId, [product._id, secondProduct._id])
        const result = await postReview(String(order._id), cafeHeaders, {
          rating: 4,
          comment: '  Good order  ',
        })

        assert.equal(result.response.status, 201)
        const data = result.body.data as Record<string, unknown>
        assert.equal(data.cafeId, String(cafeId))
        assert.deepEqual(data.productIds, [String(product._id), String(secondProduct._id)])
        assert.equal(data.comment, 'Good order')
        assert.equal(data.rating, 4)
        assert.equal(await Review.countDocuments({ orderId: order._id }), 1)

        const duplicate = await postReview(String(order._id))
        assert.equal(duplicate.response.status, 409)
        assert.equal(duplicate.body.error?.code, 'DUPLICATE_REVIEW')

        const concurrentOrder = await createOrder()
        const concurrent = await Promise.all([
          postReview(String(concurrentOrder._id), cafeHeaders, { rating: 3 }),
          postReview(String(concurrentOrder._id), cafeHeaders, { rating: 5 }),
        ])
        assert.deepEqual(
          concurrent.map(({ response }) => response.status).sort(),
          [201, 409],
        )
        assert.equal(await Review.countDocuments({ orderId: concurrentOrder._id }), 1)
      })

      await t.test('paginates product reviews, returns empty results and respects visibility', async () => {
        for (let index = 0; index < 5; index += 1) {
          const review = new Review({
            orderId: new Types.ObjectId(),
            productIds: [product._id],
            cafeId: new Types.ObjectId(),
            rating: index + 1,
            comment: `Review ${index + 1}`,
          })
          review.createdAt = new Date(Date.UTC(2026, 11, 1, 0, index))
          review.updatedAt = review.createdAt
          await review.save()
        }

        const firstPage = await request(
          `/products/${product._id}/reviews?page=1&limit=2`,
        )
        assert.equal(firstPage.response.status, 200, JSON.stringify(firstPage.body))
        assert.equal(firstPage.body.meta?.page, 1)
        assert.equal(firstPage.body.meta?.limit, 2)
        assert.equal(firstPage.body.meta?.total, 7)
        assert.equal(firstPage.body.meta?.totalPages, 4)
        assert.equal((firstPage.body.data as unknown[]).length, 2)
        const firstItems = firstPage.body.data as Record<string, unknown>[]
        assert.equal('orderId' in firstItems[0], false)
        assert.equal('email' in firstItems[0], false)

        const secondPage = await request(
          `/products/${product._id}/reviews?page=2&limit=2`,
        )
        assert.equal((secondPage.body.data as unknown[]).length, 2)
        const secondItems = secondPage.body.data as Record<string, unknown>[]
        assert.equal(
          new Set([
            ...firstItems.map((item) => item.id),
            ...secondItems.map((item) => item.id),
          ]).size,
          4,
        )
        const orderedItems = [...firstItems, ...secondItems]
        for (let index = 1; index < orderedItems.length; index += 1) {
          const previous = orderedItems[index - 1]
          const current = orderedItems[index]
          const previousTime = Date.parse(String(previous.createdAt))
          const currentTime = Date.parse(String(current.createdAt))
          assert.ok(
            previousTime > currentTime ||
              (previousTime === currentTime && String(previous.id) > String(current.id)),
            'reviews must be newest first with a stable ID tie-breaker',
          )
        }

        const cappedPage = await request(`/products/${product._id}/reviews?limit=100`)
        assert.equal(cappedPage.body.meta?.limit, 50)

        const invalidPage = await request(`/products/${product._id}/reviews?page=0`)
        assert.equal(invalidPage.response.status, 400)

        const empty = await request(`/products/${emptyProduct._id}/reviews`)
        assert.equal(empty.response.status, 200)
        assert.deepEqual(empty.body.data, [])
        assert.equal(empty.body.meta?.totalPages, 0)

        const invalidProductId = await request('/products/invalid/reviews')
        assert.equal(invalidProductId.response.status, 400)

        const missingProductId = new Types.ObjectId()
        const missingProduct = await request(`/products/${missingProductId}/reviews`)
        assert.equal(missingProduct.response.status, 404)

        const hidden = await request(`/products/${hiddenProduct._id}/reviews`)
        assert.equal(hidden.response.status, 404)

        const producerOwnProduct = await request(
          `/products/${hiddenProduct._id}/reviews`,
          {
            headers: {
              'x-mock-user-id': String(producerId),
              'x-mock-role': 'producer',
            },
          },
        )
        assert.equal(producerOwnProduct.response.status, 200)
      })
    } finally {
      if (server) {
        server.closeAllConnections()
        await new Promise<void>((resolve, reject) => {
          server?.close((error) => error ? reject(error) : resolve())
        })
      }
      if (connected) {
        await mongoose.connection.dropDatabase()
        await mongoose.disconnect()
      }
    }
  },
)
