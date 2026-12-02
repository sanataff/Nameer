import assert from 'node:assert/strict'
import test from 'node:test'
import type { Request, RequestHandler, Response } from 'express'
import { Types } from 'mongoose'
import { Order, type OrderStatus } from '../../models/Order.js'
import { Producer } from '../../models/Producer.js'
import { User } from '../../models/User.js'
import { dashboardsRouter } from './dashboards.routes.js'
import { loadCafeDashboard } from './dashboards.service.js'

const cafeId = new Types.ObjectId()
const producerId = new Types.ObjectId()
const missingProducerId = new Types.ObjectId()
const activeFilter: { cafeId: Types.ObjectId; status: { $in: readonly OrderStatus[] } } = {
  cafeId, status: { $in: ['placed', 'accepted', 'preparing', 'ready'] },
}
const pastFilter = { cafeId, status: { $in: ['completed', 'rejected', 'cancelled'] } }

test('scopes and sorts both recent lists, counts all active orders, and resolves only producer names', async (t) => {
  const active = [
    { _id: new Types.ObjectId(), producerId, status: 'ready', totalAmount: 120, createdAt: new Date('2026-12-02T12:00Z') },
    { _id: new Types.ObjectId(), producerId, status: 'placed', totalAmount: 90, createdAt: new Date('2026-12-01T12:00Z') },
  ]
  const past = [
    { _id: new Types.ObjectId(), producerId: missingProducerId, status: 'cancelled', totalAmount: 30, createdAt: new Date('2026-12-02T11:00Z') },
    { _id: new Types.ObjectId(), producerId, status: 'rejected', totalAmount: 80, createdAt: new Date('2026-12-01T11:00Z') },
  ]
  t.mock.method(Order, 'countDocuments', async (filter: unknown) => {
    assert.deepEqual(filter, activeFilter)
    return 9
  })
  const find = Order.find.bind(Order)
  const orders = t.mock.method(Order, 'find', (filter: typeof activeFilter) => {
    const isActive = filter.status.$in.includes('placed')
    assert.deepEqual(filter, isActive ? activeFilter : pastFilter)
    const query = find(filter)
    t.mock.method(query, 'exec', async () => {
      assert.deepEqual(query.getOptions(), { sort: { createdAt: -1, _id: -1 }, limit: 5 })
      assert.deepEqual(query.projection(), { _id: 1, createdAt: 1, status: 1, totalAmount: 1, producerId: 1 })
      return (isActive ? active : past).map((order) => ({ ...order, address: 'private' }))
    })
    return query
  })
  const name = { en: 'Example Bakery', ar: 'Example Bakery' }
  const producerQuery = Producer.find()
  const profiles = t.mock.method(Producer, 'find', (filter: unknown) => {
    assert.deepEqual(filter, { ownerId: { $in: [producerId.toHexString(), missingProducerId.toHexString()] } })
    return producerQuery
  })
  t.mock.method(producerQuery, 'exec', async () => {
    assert.deepEqual(producerQuery.projection(), { ownerId: 1, 'name.en': 1, 'name.ar': 1 })
    return [{ ownerId: producerId, name: { ...name, internal: true }, email: 'private@example.test' }]
  })

  const result = await loadCafeDashboard(cafeId.toHexString())
  assert.deepEqual(result, {
    currency: 'SAR',
    activeOrderCount: 9,
    recentActiveOrders: active.map(({ _id, createdAt, status, totalAmount }) => ({
      id: _id.toHexString(), createdAt: createdAt.toISOString(), status, totalAmount, producerName: name,
    })),
    recentPastOrders: past.map(({ _id, createdAt, status, totalAmount, producerId: ownerId }) => ({
      id: _id.toHexString(), createdAt: createdAt.toISOString(), status, totalAmount,
      producerName: ownerId.equals(missingProducerId) ? null : name,
    })),
  })
  assert.equal(orders.mock.callCount(), 2)
  assert.equal(profiles.mock.callCount(), 1)
})

test('requires café access and returns an uncached empty dashboard for an account without orders', async (t) => {
  let role = 'producer'
  t.mock.method(User, 'findOne', async () => ({ _id: cafeId, role, status: 'active' }))
  const count = t.mock.method(Order, 'countDocuments', async (filter: unknown) => {
    assert.deepEqual(filter, activeFilter)
    return 0
  })
  const find = Order.find.bind(Order)
  t.mock.method(Order, 'find', (filter: typeof activeFilter) => {
    const query = find(filter)
    t.mock.method(query, 'exec', async () => [])
    return query
  })
  const profiles = t.mock.method(Producer, 'find', () => assert.fail('No producer lookup is needed'))
  const layers = dashboardsRouter.stack as Array<{
    route: { path: string; stack: Array<{ handle: RequestHandler }> }
  }>
  const route = layers.find(({ route }) => route.path === '/cafe')?.route
  assert.ok(route)
  const response = { set: t.mock.fn(() => response), json: t.mock.fn() }
  const run = async (userId: string | null) => {
    const req = {
      auth: Object.assign(() => ({ userId, tokenType: 'session_token' }), {
        [Symbol.for('@clerk/express.auth')]: true,
      }),
      query: { cafeId: new Types.ObjectId().toHexString() },
      header: () => undefined,
    } as unknown as Request
    for (const { handle } of route.stack) {
      const next = t.mock.fn()
      await handle(req, response as unknown as Response, next)
      const error: unknown = next.mock.calls[0]?.arguments[0]
      if (error) throw error
    }
  }

  await assert.rejects(run(null), { statusCode: 401 })
  for (role of ['producer', 'admin']) {
    await assert.rejects(run('user_example'), { statusCode: 403 })
  }
  assert.equal(count.mock.callCount(), 0)

  role = 'cafe'
  await run('user_example')
  assert.equal(count.mock.callCount(), 1)
  assert.equal(profiles.mock.callCount(), 0)
  assert.deepEqual(response.set.mock.calls[0]?.arguments, ['Cache-Control', 'no-store'])
  assert.deepEqual(response.json.mock.calls[0]?.arguments, [{
    data: { currency: 'SAR', activeOrderCount: 0, recentActiveOrders: [], recentPastOrders: [] },
  }])
})
