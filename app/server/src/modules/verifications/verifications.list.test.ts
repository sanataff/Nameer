import assert from 'node:assert/strict'
import test from 'node:test'
import type { Request, RequestHandler, Response } from 'express'
import { Types } from 'mongoose'
import { Producer } from '../../models/Producer.js'
import { User } from '../../models/User.js'
import { adminVerificationsRouter } from './verifications.routes.js'
import { listVerificationsQuerySchema } from './verifications.schema.js'
import { listVerifications } from './verifications.service.js'

test('lists only submitted applications with the selected status and safe summary fields', async (t) => {
  const producerId = new Types.ObjectId()
  const applicationId = new Types.ObjectId()
  const submittedAt = new Date('2026-12-02T10:00:00Z')
  const filter = {
    'verificationApplication._id': { $exists: true },
    'verificationApplication.status': 'rejected',
  }
  t.mock.method(Producer, 'countDocuments', async (conditions: unknown) => {
    assert.deepEqual(conditions, filter)
    return 6
  })
  t.mock.method(Producer, 'aggregate', async (pipeline: unknown) => {
    assert.deepEqual(pipeline, [
      { $match: filter },
      { $sort: { 'verificationApplication.submittedAt': -1, 'verificationApplication._id': -1 } },
      { $skip: 5 },
      { $limit: 5 },
      {
        $project: {
          _id: 1,
          'name.en': 1,
          'name.ar': 1,
          city: 1,
          'verificationApplication._id': 1,
          'verificationApplication.status': 1,
          'verificationApplication.submittedAt': 1,
        },
      },
    ])
    return [{
      _id: producerId,
      name: { en: 'Example', ar: 'Example', internal: true },
      city: 'Riyadh',
      email: 'producer@example.test',
      verificationApplication: {
        _id: applicationId,
        status: 'rejected',
        submittedAt,
        details: { authorizationDocument: { dataUrl: 'private-file' } },
        review: { reason: 'private-reason' },
      },
    }]
  })

  const query = listVerificationsQuerySchema.parse({ page: '2', limit: '5', status: 'rejected' })
  assert.deepEqual(await listVerifications(query), {
    data: [{
      id: applicationId.toHexString(),
      producer: { id: producerId.toHexString(), name: { en: 'Example', ar: 'Example' }, city: 'Riyadh' },
      status: 'rejected',
      submittedAt: submittedAt.toISOString(),
    }],
    meta: { page: 2, limit: 5, total: 6, totalPages: 2 },
  })
})

test('returns an empty list and metadata when there are no submitted applications', async (t) => {
  t.mock.method(Producer, 'countDocuments', async (conditions: unknown) => {
    assert.deepEqual(conditions, { 'verificationApplication._id': { $exists: true } })
    return 0
  })
  const aggregate = t.mock.method(Producer, 'aggregate', () => assert.fail('Unexpected page query'))
  assert.deepEqual(await listVerifications(listVerificationsQuerySchema.parse({})), {
    data: [],
    meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
  })
  assert.equal(aggregate.mock.callCount(), 0)
})

test('validates allowed statuses and pagination query fields', () => {
  for (const status of ['pending', 'approved', 'rejected']) {
    assert.equal(listVerificationsQuerySchema.parse({ status }).status, status)
  }
  for (const query of [{ status: 'active' }, { status: ['approved', 'pending'] }, { page: '0' }, { limit: 'x' }, { ownerId: 'other' }]) {
    assert.equal(listVerificationsQuerySchema.safeParse(query).success, false)
  }
})

test('enforces authentication and admin role before listing, and sends private cache headers', async (t) => {
  let role = 'producer'
  t.mock.method(User, 'findOne', async () => ({ _id: new Types.ObjectId(), role, status: 'active' }))
  const count = t.mock.method(Producer, 'countDocuments', async () => 0)
  const [{ route }] = adminVerificationsRouter.stack as Array<{ route: { stack: Array<{ handle: RequestHandler }> } }>
  const [authenticate, authorize, validateQuery, list] = route.stack.map(({ handle }) => handle)
  const response = {
    set: t.mock.fn(() => response),
    json: t.mock.fn(),
  }
  const res = response as unknown as Response
  const request = (userId: string | null, query = {}) => ({
    auth: Object.assign(() => ({ userId, tokenType: 'session_token' }), {
      [Symbol.for('@clerk/express.auth')]: true,
    }),
    header: () => undefined,
    query,
  }) as unknown as Request
  const run = async (req: Request) => {
    for (const handler of [authenticate, authorize, validateQuery]) {
      const next = t.mock.fn()
      await handler(req, res, next)
      assert.equal(next.mock.callCount(), 1)
      const error: unknown = next.mock.calls[0]?.arguments[0]
      if (error) throw error
    }
    await list(req, res, assert.ifError)
  }

  await assert.rejects(run(request(null)), { statusCode: 401 })
  await assert.rejects(run(request('user_example')), { statusCode: 403 })
  role = 'admin'
  await assert.rejects(run(request('user_example', { status: 'active' })), { name: 'ZodError' })
  assert.equal(count.mock.callCount(), 0)
  await run(request('user_example'))
  assert.equal(count.mock.callCount(), 1)
  assert.deepEqual(response.set.mock.calls[0]?.arguments, ['Cache-Control', 'no-store'])
  assert.deepEqual(response.json.mock.calls[0]?.arguments, [{
    data: [],
    meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
  }])
})
