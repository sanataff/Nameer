import assert from 'node:assert/strict'
import test from 'node:test'
import type { Request, RequestHandler, Response } from 'express'
import { Types } from 'mongoose'
import { Order } from '../../models/Order.js'
import { Producer } from '../../models/Producer.js'
import { User } from '../../models/User.js'
import { dashboardsRouter } from './dashboards.routes.js'
import { loadAdminDashboard } from './dashboards.service.js'

test('summarizes platform records and exposes only the fields needed for recent rows', async (t) => {
  const cafeId = new Types.ObjectId()
  const missingCafeId = new Types.ObjectId()
  const orderId = new Types.ObjectId()
  const olderOrderId = new Types.ObjectId()
  const createdAt = new Date('2026-12-02T10:00:00Z')
  const olderDate = new Date('2026-12-01T10:00:00Z')
  t.mock.method(User, 'aggregate', async (pipeline: unknown) => {
    assert.deepEqual(pipeline, [
      { $match: { role: { $in: ['producer', 'cafe'] } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    return [{ _id: 'active', count: 8 }, { _id: 'suspended', count: 2 }]
  })
  t.mock.method(Order, 'aggregate', async (pipeline: unknown) => {
    assert.deepEqual(pipeline, [{ $group: {
      _id: '$status',
      count: { $sum: 1 },
      completedValue: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$totalAmount', 0] } },
    } }])
    return [{ _id: 'completed', count: 3, completedValue: 350 }, { _id: 'rejected', count: 2, completedValue: 0 }]
  })
  const producerCounts = t.mock.method(Producer, 'countDocuments', async (filter: Record<string, unknown>) => (
    filter.status === 'approved' ? 4 : 1
  ))
  const userFind = User.find.bind(User)
  t.mock.method(User, 'find', (filter: { role: 'cafe' | { $in: ['producer', 'cafe'] }; _id?: { $in: string[] } }) => {
    const query = userFind(filter)
    t.mock.method(query, 'exec', async () => {
      if (filter.role === 'cafe') {
        assert.deepEqual(filter, { role: 'cafe', _id: { $in: [missingCafeId.toHexString()] } })
        assert.deepEqual(query.projection(), { _id: 1, 'profile.businessName': 1 })
        return []
      } else {
        assert.deepEqual(filter, { role: { $in: ['producer', 'cafe'] } })
        assert.deepEqual(query.getOptions(), { sort: { createdAt: -1, _id: -1 }, limit: 5 })
        assert.deepEqual(query.projection(), { _id: 1, role: 1, status: 1, createdAt: 1, 'profile.businessName': 1 })
      }
      return [{ _id: cafeId, role: 'cafe', status: 'active', createdAt, email: 'private@example.test',
        clerkId: 'private-id', profile: { businessName: 'Example Café', address: 'private' } }]
    })
    return query
  })
  const ordersQuery = Order.find()
  t.mock.method(Order, 'find', () => ordersQuery)
  t.mock.method(ordersQuery, 'exec', async () => {
    assert.deepEqual(ordersQuery.getOptions(), { sort: { createdAt: -1, _id: -1 }, limit: 5 })
    assert.deepEqual(ordersQuery.projection(), { _id: 1, cafeId: 1, status: 1, totalAmount: 1, createdAt: 1 })
    return [
      { _id: orderId, cafeId, createdAt, status: 'completed', totalAmount: 120, payment: 'cash', address: 'private' },
      { _id: olderOrderId, cafeId: missingCafeId, createdAt: olderDate, status: 'rejected', totalAmount: 40 },
    ]
  })

  assert.deepEqual(await loadAdminDashboard(), {
    currency: 'SAR',
    totalAccounts: 10,
    approvedProducers: 4,
    pendingVerificationApplications: 1,
    totalOrders: 5,
    completedOrderValue: 350,
    accountCountsByStatus: { active: 8, suspended: 2 },
    orderCountsByStatus: { placed: 0, accepted: 0, preparing: 0, ready: 0, completed: 3, rejected: 2, cancelled: 0 },
    recentStores: [{ id: cafeId.toHexString(), businessName: 'Example Café', role: 'cafe', status: 'active', createdAt: createdAt.toISOString() }],
    recentOrders: [
      { id: orderId.toHexString(), cafeName: 'Example Café', status: 'completed', totalAmount: 120, createdAt: createdAt.toISOString() },
      { id: olderOrderId.toHexString(), cafeName: null, status: 'rejected', totalAmount: 40, createdAt: olderDate.toISOString() },
    ],
  })
  assert.deepEqual(producerCounts.mock.calls.map(({ arguments: args }) => args[0]), [
    { status: 'approved', ownerId: { $ne: null } },
    { 'verificationApplication._id': { $exists: true }, 'verificationApplication.status': 'pending' },
  ])
})

test('restricts the admin route and returns an uncached, empty dashboard for an empty dataset', async (t) => {
  let role = 'producer'
  t.mock.method(User, 'findOne', async () => ({ _id: new Types.ObjectId(), role, status: 'active' }))
  const aggregate = t.mock.method(User, 'aggregate', async () => [])
  t.mock.method(Order, 'aggregate', async () => [])
  t.mock.method(Producer, 'countDocuments', async () => 0)
  const stores = User.find()
  const orders = Order.find()
  t.mock.method(stores, 'exec', async () => [])
  t.mock.method(orders, 'exec', async () => [])
  const users = t.mock.method(User, 'find', () => stores)
  t.mock.method(Order, 'find', () => orders)
  const layers = dashboardsRouter.stack as Array<{
    route: { path: string; stack: Array<{ handle: RequestHandler }> }
  }>
  const route = layers.find(({ route }) => route.path === '/admin')?.route
  assert.ok(route)
  const response = { set: t.mock.fn(() => response), json: t.mock.fn() }
  const run = async (userId: string | null) => {
    const req = {
      auth: Object.assign(() => ({ userId, tokenType: 'session_token' }), {
        [Symbol.for('@clerk/express.auth')]: true,
      }),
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
  for (role of ['producer', 'cafe']) {
    await assert.rejects(run('user_example'), { statusCode: 403 })
  }
  assert.equal(aggregate.mock.callCount(), 0)
  role = 'admin'
  await run('user_example')
  assert.equal(users.mock.callCount(), 1)
  assert.deepEqual(response.set.mock.calls[0]?.arguments, ['Cache-Control', 'no-store'])
  assert.deepEqual(response.json.mock.calls[0]?.arguments, [{
    data: {
      currency: 'SAR', totalAccounts: 0, approvedProducers: 0, pendingVerificationApplications: 0,
      totalOrders: 0, completedOrderValue: 0, accountCountsByStatus: { active: 0, suspended: 0 },
      orderCountsByStatus: { placed: 0, accepted: 0, preparing: 0, ready: 0, completed: 0, rejected: 0, cancelled: 0 },
      recentStores: [], recentOrders: [],
    },
  }])
})
