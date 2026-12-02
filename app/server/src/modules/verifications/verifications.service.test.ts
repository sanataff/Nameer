import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import type { Request, RequestHandler, Response } from 'express'
import { Types } from 'mongoose'
import { Producer } from '../../models/Producer.js'
import { producerVerificationRouter } from './verifications.routes.js'
import { submitVerificationBodySchema } from './verifications.schema.js'
import { submitVerification } from './verifications.service.js'

const document = { fileName: 'example.pdf', mimeType: 'application/pdf' as const, dataUrl: 'data:application/pdf;base64,AA==' }
const details = {
  authorizationType: 'freelance',
  authorizationNumber: 'AUTH-1',
  authorizationExpiry: '2027-01-01',
  authorizationDocument: document,
  healthCertificateNumber: 'HEALTH-1',
  healthCertificateExpiry: '2027-01-01',
  healthCertificateDocument: document,
}
const ownerId = new Types.ObjectId()
const user = { id: ownerId.toHexString(), profile: { ...details, businessName: 'Example' } }
const conflict = { statusCode: 409, code: 'VERIFICATION_SUBMISSION_CONFLICT' }

function mockProducer(t: TestContext, status = 'pending', currentApplicationStatus?: string) {
  let applicationStatus = currentApplicationStatus
  const update = t.mock.method(Producer, 'findOneAndUpdate', async (
    filter: unknown,
    changes: { $set: { status: string; verificationApplication: unknown } },
  ) => {
    assert.deepEqual(filter, {
      ownerId,
      status: { $ne: 'approved' },
      $or: [{ verificationApplication: null }, { 'verificationApplication.status': 'rejected' }],
    })
    if (status === 'approved' || (applicationStatus && applicationStatus !== 'rejected')) return null
    status = changes.$set.status
    applicationStatus = status
    return { _id: new Types.ObjectId() }
  })
  t.mock.method(Producer, 'exists', async (filter: unknown) => {
    assert.deepEqual(filter, { ownerId })
    return { _id: new Types.ObjectId() }
  })
  return update
}

test('submits saved onboarding details without re-uploading and returns only public application metadata', async (t) => {
  const update = mockProducer(t)
  const result = await submitVerification(user, submitVerificationBodySchema.parse({}))
  const set = update.mock.calls[0]?.arguments[1]?.$set
  assert.ok(set)
  assert.equal(set.status, 'pending')
  assert.deepEqual(set.verificationApplication, {
    _id: new Types.ObjectId(result.id),
    submittedAt: new Date(result.submittedAt),
    status: 'pending',
    details,
  })
  assert.deepEqual(result, { id: result.id, submittedAt: result.submittedAt, status: 'pending' })
  await assert.rejects(submitVerification(user), conflict)
})

test('rejects partial submissions, client-assigned review data, and invalid saved details', async (t) => {
  assert.equal(submitVerificationBodySchema.parse(undefined), undefined)
  for (const input of [
    { authorizationType: 'freelance' },
    { ...details, status: 'approved' },
    { ...details, reviewerId: ownerId.toHexString() },
    { ...details, reason: 'Self-approved' },
  ]) {
    assert.equal(submitVerificationBodySchema.safeParse(input).success, false)
  }
  const update = t.mock.method(Producer, 'findOneAndUpdate', () => assert.fail('Invalid data must not reach the database'))
await assert.rejects(submitVerification({ ...user, profile: {} }), {
  statusCode: 400,
  code: 'INCOMPLETE_VERIFICATION_DETAILS',
})
  assert.equal(update.mock.callCount(), 0)
})

test('guards the submission route against non-producer roles', () => {
  const [{ route }] = producerVerificationRouter.stack as Array<{ route: { stack: Array<{ handle: RequestHandler }> } }>
  const roleGuard = route.stack[1].handle
  for (const role of ['admin', 'cafe']) {
    roleGuard({ user: { ...user, role } } as Request, {} as Response, (error) => {
      assert.equal(error?.statusCode, 403)
    })
  }
})

test('allows only one concurrent submission', async (t) => {
  mockProducer(t)
  const results = await Promise.allSettled([submitVerification(user), submitVerification(user)])
  assert.equal(results[0].status, 'fulfilled')
  assert.equal(results[1].status, 'rejected')
  if (results[1].status === 'rejected') assert.equal(results[1].reason.code, conflict.code)
})

test('allows rejected producers to resubmit a full snapshot with a new application ID', async (t) => {
  const update = mockProducer(t, 'rejected', 'rejected')
  const replacement = { ...details, authorizationNumber: 'AUTH-2' }
  const result = await submitVerification(user, submitVerificationBodySchema.parse(replacement))
  assert.ok(Types.ObjectId.isValid(result.id))
  const set = update.mock.calls[0]?.arguments[1]?.$set
  assert.ok(set)
  assert.deepEqual(set.verificationApplication, {
    _id: new Types.ObjectId(result.id),
    submittedAt: new Date(result.submittedAt),
    status: 'pending',
    details: replacement,
  })
})

test('blocks approved producers and approved applications even if the catalog status changed', async (t) => {
  await t.test('approved producer', async (subtest) => {
    mockProducer(subtest, 'approved')
    await assert.rejects(submitVerification(user), conflict)
  })
  mockProducer(t, 'pending', 'approved')
  await assert.rejects(submitVerification(user), conflict)
})

test('returns 404 for a missing producer profile', async (t) => {
  t.mock.method(Producer, 'findOneAndUpdate', async () => null)
  t.mock.method(Producer, 'exists', async () => null)
  await assert.rejects(submitVerification(user), {
    statusCode: 404,
    code: 'PRODUCER_PROFILE_NOT_FOUND',
  })
})
