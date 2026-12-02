import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import type { Request, RequestHandler, Response } from 'express'
import { Types } from 'mongoose'
import { Order } from '../../models/Order.js'
import { Producer } from '../../models/Producer.js'
import { Product } from '../../models/Product.js'
import { User } from '../../models/User.js'
import { dashboardsRouter } from './dashboards.routes.js'
import { loadProducerDashboard } from './dashboards.service.js'

const producerId = new Types.ObjectId()

function mockCatalog(t: TestContext, hasData: boolean, profileWithoutName = false) {
  const name = { en: 'Example', ar: 'Example' }
  const _id = new Types.ObjectId()
  const product = {
    _id, name, category: 'bakery', price: 20, quantity: 0, availability: 'unavailable',
  }
  const profileQuery = Producer.findOne()
  t.mock.method(Producer, 'findOne', (filter: unknown) => {
    assert.deepEqual(filter, { ownerId: producerId })
    return profileQuery
  })
  t.mock.method(profileQuery, 'exec', async () => {
    assert.deepEqual(profileQuery.projection(), { 'name.en': 1, 'name.ar': 1 })
    if (profileWithoutName) return {}
    return hasData ? { name, email: 'private@example.test' } : null
  })
  const productsQuery = Product.find()
  t.mock.method(Product, 'find', (filter: unknown) => {
    assert.deepEqual(filter, { producerId })
    return productsQuery
  })
  t.mock.method(productsQuery, 'exec', async () => {
    assert.deepEqual(productsQuery.getOptions(), { sort: { createdAt: -1, _id: -1 }, limit: 3 })
    assert.deepEqual(productsQuery.projection(), {
      'name.en': 1, 'name.ar': 1, category: 1, price: 1, quantity: 1, availability: 1,
    })
    return hasData ? [{ ...product, producerId, internal: 'private' }] : []
  })
  const { _id: productId, ...fields } = product
  return { name, product: { id: productId.toHexString(), ...fields } }
}

test('scopes completed value and product summaries to the producer and uses Riyadh midnight', async (t) => {
  const { name, product } = mockCatalog(t, true)
  const now = new Date('2026-12-01T21:30:00Z') // Dec 2, 00:30 in Riyadh.
  const current = { $gte: new Date('2026-11-30T21:00:00Z'), $lt: now }
  const previous = { $gte: new Date('2026-10-31T21:00:00Z'), $lt: new Date('2026-11-01T21:30:00Z') }
  const sales = { $gte: new Date('2026-11-25T21:00:00Z'), $lt: now }

  t.mock.method(Order, 'aggregate', async (pipeline: unknown) => {
    assert.deepEqual(pipeline, [
      { $match: { producerId, status: 'completed', $or: [
        { completedAt: current }, { completedAt: previous }, { completedAt: sales },
      ] } },
      { $facet: {
        current: [
          { $match: { completedAt: current } },
          { $group: { _id: null, amount: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
        ],
        previous: [{ $match: { completedAt: previous } }, { $group: { _id: null, amount: { $sum: '$totalAmount' } } }],
        daily: [
          { $match: { completedAt: sales } },
          { $group: {
            _id: { $dateToString: { date: '$completedAt', format: '%Y-%m-%d', timezone: 'Asia/Riyadh' } },
            amount: { $sum: '$totalAmount' },
          } },
        ],
      } },
    ])
    return [{
      current: [{ amount: 150, count: 2 }],
      previous: [{ amount: 100 }],
      daily: [{ _id: '2026-11-30', amount: 20 }, { _id: '2026-12-02', amount: 150 }],
    }]
  })

  assert.deepEqual(await loadProducerDashboard(producerId.toHexString(), now), {
    businessName: name,
    currency: 'SAR',
    reportingPeriod: { timeZone: 'Asia/Riyadh', start: current.$gte.toISOString(), end: now.toISOString() },
    monthlyRevenue: 150,
    completedOrdersThisMonth: 2,
    revenueChangePercent: 50,
    salesByDay: [
      { date: '2026-11-26', amount: 0 }, { date: '2026-11-27', amount: 0 },
      { date: '2026-11-28', amount: 0 }, { date: '2026-11-29', amount: 0 },
      { date: '2026-11-30', amount: 20 }, { date: '2026-12-01', amount: 0 },
      { date: '2026-12-02', amount: 150 },
    ],
    monthlyTarget: null,
    recentProducts: [product],
  })
})

test('clamps a short previous month and returns valid empty dashboard data', async (t) => {
  mockCatalog(t, false)
  t.mock.method(Order, 'aggregate', async (pipeline: Array<{ $match?: { $or: unknown[] } }>) => {
    assert.deepEqual(pipeline[0].$match?.$or[1], {
      completedAt: { $gte: new Date('2026-01-31T21:00:00Z'), $lt: new Date('2026-02-28T21:00:00Z') },
    })
    return [{ current: [], previous: [], daily: [] }]
  })
  const data = await loadProducerDashboard(producerId.toHexString(), new Date('2026-03-30T22:00:00Z'))
  assert.equal(data.businessName, null)
  assert.equal(data.monthlyRevenue, 0)
  assert.equal(data.completedOrdersThisMonth, 0)
  assert.equal(data.revenueChangePercent, null)
  assert.equal(data.monthlyTarget, null)
  assert.deepEqual(data.recentProducts, [])
  assert.deepEqual(data.salesByDay.map(({ amount }) => amount), Array(7).fill(0))
})

test('starts a new Riyadh reporting year at local midnight and handles a missing catalog name', async (t) => {
  mockCatalog(t, false, true)
  const now = new Date('2026-12-31T21:00:00Z')
  t.mock.method(Order, 'aggregate', async (pipeline: Array<{ $match?: { $or: unknown[] } }>) => {
    assert.deepEqual(pipeline[0].$match?.$or, [
      { completedAt: { $gte: now, $lt: now } },
      { completedAt: { $gte: new Date('2026-11-30T21:00:00Z'), $lt: new Date('2026-11-30T21:00:00Z') } },
      { completedAt: { $gte: new Date('2026-12-25T21:00:00Z'), $lt: now } },
    ])
    return [{ current: [], previous: [], daily: [{ _id: '2026-12-31', amount: 20 }] }]
  })

  const data = await loadProducerDashboard(producerId.toHexString(), now)
  assert.equal(data.businessName, null)
  assert.equal(data.monthlyRevenue, 0)
  assert.equal(data.revenueChangePercent, null)
  assert.deepEqual(data.salesByDay.slice(-2), [
    { date: '2026-12-31', amount: 20 },
    { date: '2027-01-01', amount: 0 },
  ])
})

test('requires an authenticated producer and serves the dashboard without caching', async (t) => {
  let role = 'cafe'
  t.mock.method(User, 'findOne', async () => ({ _id: producerId, role, status: 'active' }))
  mockCatalog(t, false)
  const aggregate = t.mock.method(Order, 'aggregate', async () => [])
  const [{ route }] = dashboardsRouter.stack as Array<{ route: { stack: Array<{ handle: RequestHandler }> } }>
  const response = { set: t.mock.fn(() => response), json: t.mock.fn() }
  const run = async (userId: string | null) => {
    const req = {
      auth: Object.assign(() => ({ userId, tokenType: 'session_token' }), {
        [Symbol.for('@clerk/express.auth')]: true,
      }),
      header: () => undefined,
      query: { producerId: new Types.ObjectId().toHexString() },
    } as unknown as Request
    for (const { handle } of route.stack) {
      const next = t.mock.fn()
      await handle(req, response as unknown as Response, next)
      const error: unknown = next.mock.calls[0]?.arguments[0]
      if (error) throw error
    }
  }

  await assert.rejects(run(null), { statusCode: 401 })
  await assert.rejects(run('user_example'), { statusCode: 403 })
  role = 'admin'
  await assert.rejects(run('user_example'), { statusCode: 403 })
  assert.equal(aggregate.mock.callCount(), 0)
  role = 'producer'
  await run('user_example')
  assert.equal(aggregate.mock.callCount(), 1)
  assert.deepEqual(response.set.mock.calls[0]?.arguments, ['Cache-Control', 'no-store'])
  assert.equal(response.json.mock.callCount(), 1)
})
