import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import type { Request, RequestHandler, Response } from 'express'
import { Types } from 'mongoose'
import { Notification } from '../../models/Notification.js'
import { Producer } from '../../models/Producer.js'
import { User } from '../../models/User.js'
import { adminVerificationsRouter } from './verifications.routes.js'
import { reviewVerification } from './verifications.service.js'

const applicationId = new Types.ObjectId()
const adminId = new Types.ObjectId()
const ownerId = new Types.ObjectId()
const id = applicationId.toHexString()
const conflict = { statusCode: 409, code: 'VERIFICATION_REVIEW_CONFLICT' }
type Review = { reviewerId: Types.ObjectId; reviewedAt: Date; reason: string }
type DecisionWrite = { $set: {
  status: 'approved' | 'rejected'
  'verificationApplication.status': 'approved' | 'rejected'
  'verificationApplication.review': Review
} }

function mockPendingApplication(t: TestContext) {
  const record = {
    status: 'pending',
    application: { status: 'pending', review: null as Review | null },
  }
  const update = t.mock.method(Producer, 'findOneAndUpdate', async (filter: unknown, change: DecisionWrite, options: unknown) => {
    assert.deepEqual(filter, {
      'verificationApplication._id': applicationId,
      'verificationApplication.status': 'pending',
    })
    assert.deepEqual(options, { returnDocument: 'after', runValidators: true, projection: { ownerId: 1 } })
    if (record.application.status !== 'pending') return null
    assert.deepEqual(Object.keys(change.$set).sort(), [
      'status', 'verificationApplication.review', 'verificationApplication.status',
    ])
    record.status = change.$set.status
    record.application.status = change.$set['verificationApplication.status']
    record.application.review = change.$set['verificationApplication.review']
    return { _id: new Types.ObjectId(), ownerId }
  })
  t.mock.method(Producer, 'exists', async (filter: unknown) => {
    assert.deepEqual(filter, { 'verificationApplication._id': applicationId })
    return { _id: new Types.ObjectId() }
  })
  const notify = t.mock.method(Notification, 'create', async (_input: unknown) => record.application.status)
  return { record, update, notify }
}

for (const status of ['approved', 'rejected'] as const) {
  test(`saves ${status} in both statuses with server-assigned review metadata`, async (t) => {
    const { record, update, notify } = mockPendingApplication(t)
    const reason = 'Documents evaluated'
    const decision = await reviewVerification(id, adminId.toHexString(), { status, reason })
    assert.equal(update.mock.callCount(), 1)
    assert.equal(record.status, status)
    assert.equal(record.application.status, status)
    assert.equal(notify.mock.callCount(), 1)
    assert.equal(await notify.mock.calls[0]?.result, status)
    assert.deepEqual(notify.mock.calls[0]?.arguments[0], {
      recipientId: ownerId,
      eventId: `verification:${id}:${status}`,
      type: `verification_${status}`,
      verificationApplicationId: applicationId,
    })
    const review = record.application.review
    assert.ok(review?.reviewedAt instanceof Date)
    assert.deepEqual(review.reviewerId, adminId)
    assert.deepEqual(decision, {
      id, status, review: { reviewerId: adminId.toHexString(), reviewedAt: review.reviewedAt.toISOString(), reason },
    })
  })
}

test('returns 404 for a nonexistent application', async (t) => {
  const notify = t.mock.method(Notification, 'create', () => assert.fail('Missing application must not notify'))
  t.mock.method(Producer, 'findOneAndUpdate', async () => null)
  t.mock.method(Producer, 'exists', async () => null)
  await assert.rejects(reviewVerification(id, adminId.toHexString(), { status: 'approved', reason: 'Checked' }), {
    statusCode: 404,
    code: 'VERIFICATION_APPLICATION_NOT_FOUND',
  })
  assert.equal(notify.mock.callCount(), 0)
})

test('preserves the winning decision across competing and repeated reviews', async (t) => {
  const { record, notify } = mockPendingApplication(t)
  const results = await Promise.allSettled([
    reviewVerification(id, adminId.toHexString(), { status: 'approved', reason: 'First decision' }),
    reviewVerification(id, adminId.toHexString(), { status: 'rejected', reason: 'Competing decision' }),
  ])
  assert.equal(results[0].status, 'fulfilled')
  assert.equal(results[1].status, 'rejected')
  if (results[1].status === 'rejected') {
    assert.equal(results[1].reason.statusCode, conflict.statusCode)
    assert.equal(results[1].reason.code, conflict.code)
  }

  const review = record.application.review
  await assert.rejects(reviewVerification(id, adminId.toHexString(), { status: 'approved', reason: 'Repeated' }), conflict)
  assert.equal(record.application.review, review)
  assert.equal(review?.reason, 'First decision')
  assert.equal(record.status, 'approved')
  assert.equal(record.application.status, 'approved')
  assert.equal(notify.mock.callCount(), 1)
})

test('a failed review write never attempts a notification', async (t) => {
  const failure = new Error('review write failed')
  t.mock.method(Producer, 'findOneAndUpdate', async () => { throw failure })
  const notify = t.mock.method(Notification, 'create', () => assert.fail('Failed review must not notify'))
  await assert.rejects(reviewVerification(id, adminId.toHexString(), { status: 'approved', reason: 'Checked' }), failure)
  assert.equal(notify.mock.callCount(), 0)
})

test('preserves the saved decision when notification insertion fails', async (t) => {
  const { record, notify } = mockPendingApplication(t)
  notify.mock.mockImplementation(async () => { throw new Error('notification write failed') })
  const log = t.mock.method(console, 'error', () => {})
  const result = await reviewVerification(id, adminId.toHexString(), { status: 'rejected', reason: 'Checked' })
  assert.equal(result.status, 'rejected')
  assert.equal(record.status, 'rejected')
  assert.deepEqual(log.mock.calls[0]?.arguments, [
    `[notifications] Could not save notification for verification:${id}:rejected`,
  ])
})

test('treats a duplicate notification for the same verification event as already delivered', async (t) => {
  const { notify } = mockPendingApplication(t)
  notify.mock.mockImplementation(async () => {
    throw Object.assign(new Error('duplicate event'), {
      code: 11000,
      keyPattern: { recipientId: 1, eventId: 1 },
    })
  })
  const log = t.mock.method(console, 'error', () => {})
  const result = await reviewVerification(id, adminId.toHexString(), { status: 'approved', reason: 'Checked' })
  assert.equal(result.status, 'approved')
  assert.equal(notify.mock.callCount(), 1)
  assert.equal(log.mock.callCount(), 0)
})

test('requires admin access and validates the ID and decision before writing', async (t) => {
  let role = 'producer'
  t.mock.method(User, 'findOne', async () => ({ _id: adminId, role, status: 'active' }))
  const { record, update, notify } = mockPendingApplication(t)
  const layers = adminVerificationsRouter.stack as unknown as Array<{
    route: { methods: { patch?: boolean }; stack: Array<{ handle: RequestHandler }> }
  }>
  const route = layers.find((layer) => layer.route.methods.patch)?.route
  assert.ok(route)
  const response = { set: t.mock.fn(() => response), json: t.mock.fn() }
  const run = async (userId: string | null, body: unknown, applicationIdParam = id) => {
    const req = {
      auth: Object.assign(() => ({ userId, tokenType: 'session_token' }), {
        [Symbol.for('@clerk/express.auth')]: true,
      }),
      header: () => undefined,
      params: { applicationId: applicationIdParam },
      body,
    } as unknown as Request
    for (const { handle } of route.stack) {
      const next = t.mock.fn()
      await handle(req, response as unknown as Response, next)
      const error: unknown = next.mock.calls[0]?.arguments[0]
      if (error) throw error
    }
  }

  const valid = { status: 'approved', reason: ' Checked ' }
  await assert.rejects(run(null, valid), { statusCode: 401 })
  for (role of ['producer', 'cafe']) {
    await assert.rejects(run('user_example', valid), { statusCode: 403 })
  }
  role = 'admin'
  await assert.rejects(run('user_example', valid, 'bad-id'), { name: 'ZodError' })
  for (const invalid of [{ status: 'approved' }, { ...valid, status: 'pending' }, { ...valid, reason: ' ' }, { ...valid, reviewerId: id }]) {
    await assert.rejects(run('user_example', invalid), { name: 'ZodError' })
  }
  assert.equal(update.mock.callCount(), 0)
  assert.equal(notify.mock.callCount(), 0)
  await run('user_example', valid)
  assert.equal(update.mock.callCount(), 1)
  assert.deepEqual(response.set.mock.calls[0]?.arguments, ['Cache-Control', 'no-store'])
  assert.deepEqual(response.json.mock.calls[0]?.arguments, [{
    data: {
      id,
      status: 'approved',
      review: {
        reviewerId: adminId.toHexString(),
        reviewedAt: record.application.review?.reviewedAt.toISOString(),
        reason: 'Checked',
      },
    },
  }])
})
