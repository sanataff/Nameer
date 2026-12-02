import assert from 'node:assert/strict'
import test from 'node:test'
import type { Request, RequestHandler, Response } from 'express'
import { Types } from 'mongoose'
import { Producer } from '../../models/Producer.js'
import { User } from '../../models/User.js'
import { adminVerificationsRouter } from './verifications.routes.js'
import { getVerification } from './verifications.service.js'

const applicationId = new Types.ObjectId()
const producerId = new Types.ObjectId()
const reviewerId = new Types.ObjectId()
const submittedAt = new Date('2026-12-02T10:00:00Z')
const reviewedAt = new Date('2026-12-02T11:00:00Z')
const document = { fileName: 'sample.pdf', mimeType: 'application/pdf', dataUrl: 'data:application/pdf;base64,AA==' }
const details = {
  authorizationType: 'freelance',
  authorizationNumber: 'AUTH-1',
  authorizationExpiry: '2027-01-01',
  authorizationDocument: document,
  healthCertificateNumber: 'HEALTH-1',
  healthCertificateExpiry: '2027-01-01',
  healthCertificateDocument: document,
}

test('returns the submitted snapshot and allowlisted review and document fields', async (t) => {
  const aggregate = t.mock.method(Producer, 'aggregate', async (_pipeline: unknown) => [{
    _id: producerId,
    name: { en: 'Example Bakery', ar: 'Example Bakery', internal: true },
    city: 'Riyadh',
    email: 'producer@example.test',
    profile: { authorizationNumber: 'CHANGED' },
    verificationApplication: {
      _id: applicationId,
      status: 'approved',
      submittedAt,
      details: {
        ...details,
        authorizationDocument: { ...document, storageKey: 'internal' },
        healthCertificateDocument: { ...document, storageKey: 'internal' },
        phone: 'private',
      },
      review: { reviewerId, reviewedAt, reason: 'Verified', internal: true },
    },
  }])

  assert.deepEqual(await getVerification(applicationId.toHexString()), {
    id: applicationId.toHexString(),
    producer: { id: producerId.toHexString(), name: { en: 'Example Bakery', ar: 'Example Bakery' }, city: 'Riyadh' },
    status: 'approved',
    submittedAt: submittedAt.toISOString(),
    details,
    review: { reviewerId: reviewerId.toHexString(), reviewedAt: reviewedAt.toISOString(), reason: 'Verified' },
  })
  const pipeline = aggregate.mock.calls[0]?.arguments[0]
  assert.ok(Array.isArray(pipeline))
  assert.deepEqual(pipeline[0], { $match: { 'verificationApplication._id': applicationId } })
  const projection = pipeline[2].$project
  assert.equal(projection['verificationApplication.details.authorizationDocument.dataUrl'], 1)
  assert.equal(projection.verificationApplication, undefined)
  assert.equal(projection.profile, undefined)
  assert.equal(projection.email, undefined)
  assert.equal(projection.ownerId, undefined)
})

test('returns 404 for a valid application ID that does not exist', async (t) => {
  t.mock.method(Producer, 'aggregate', async () => [])
  await assert.rejects(getVerification(applicationId.toHexString()), {
    statusCode: 404,
    code: 'VERIFICATION_APPLICATION_NOT_FOUND',
  })
})

test('requires an admin and a valid ID before reading details and disables caching', async (t) => {
  let role = 'producer'
  t.mock.method(User, 'findOne', async () => ({ _id: reviewerId, role, status: 'active' }))
  const aggregate = t.mock.method(Producer, 'aggregate', async () => [{
    _id: producerId,
    name: { en: 'Example', ar: 'Example' },
    city: 'Riyadh',
    verificationApplication: { _id: applicationId, status: 'pending', submittedAt, details },
  }])
  const layers = adminVerificationsRouter.stack as Array<{
    route: { path: string; stack: Array<{ handle: RequestHandler }> }
  }>
  const route = layers.find((layer) => layer.route.path === '/:applicationId')?.route
  assert.ok(route)
  const response = {
    set: t.mock.fn(() => response),
    json: t.mock.fn(),
  }
  const run = async (userId: string | null, id = applicationId.toHexString()) => {
    const req = {
      auth: Object.assign(() => ({ userId, tokenType: 'session_token' }), {
        [Symbol.for('@clerk/express.auth')]: true,
      }),
      header: () => undefined,
      params: { applicationId: id },
    } as unknown as Request
    const res = response as unknown as Response
    for (const { handle } of route.stack) {
      const next = t.mock.fn()
      await handle(req, res, next)
      const error: unknown = next.mock.calls[0]?.arguments[0]
      if (error) throw error
    }
  }

  await assert.rejects(run(null), { statusCode: 401 })
  await assert.rejects(run('user_example'), { statusCode: 403 })
  role = 'admin'
  await assert.rejects(run('user_example', 'not-an-id'), { name: 'ZodError' })
  assert.equal(aggregate.mock.callCount(), 0)

  await run('user_example')
  assert.equal(aggregate.mock.callCount(), 1)
  assert.deepEqual(response.set.mock.calls[0]?.arguments, ['Cache-Control', 'no-store'])
  assert.deepEqual(response.json.mock.calls[0]?.arguments, [{
    data: {
      id: applicationId.toHexString(),
      producer: { id: producerId.toHexString(), name: { en: 'Example', ar: 'Example' }, city: 'Riyadh' },
      status: 'pending',
      submittedAt: submittedAt.toISOString(),
      details,
      review: null,
    },
  }])
})
