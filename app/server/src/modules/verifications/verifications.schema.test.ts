import assert from 'node:assert/strict'
import test from 'node:test'
import { Types } from 'mongoose'
import { Producer } from '../../models/Producer.js'
import { producerVerificationDetailsSchema } from '../auth/auth.schema.js'
import {
  listVerificationsQuerySchema,
  reviewVerificationSchema,
  submitVerificationSchema,
  verificationApplicationIdParamSchema,
} from './verifications.schema.js'

const document = { fileName: 'sample.pdf', mimeType: 'application/pdf', dataUrl: 'data:application/pdf;base64,AA==' }
const details = {
  authorizationType: ' freelance ',
  authorizationNumber: 'AUTH-1',
  authorizationExpiry: '2027-01-01',
  authorizationDocument: document,
  healthCertificateNumber: 'HEALTH-1',
  healthCertificateExpiry: '2027-01-01',
  healthCertificateDocument: document,
}

test('submission reuses onboarding rules and rejects server-owned fields', () => {
  assert.deepEqual(submitVerificationSchema.parse(details), producerVerificationDetailsSchema.parse(details))
  for (const input of [
    { ...details, status: 'approved' },
    { ...details, authorizationDocument: { ...document, mimeType: 'text/plain' } },
    { ...details, healthCertificateDocument: undefined },
  ]) {
    assert.equal(submitVerificationSchema.safeParse(input).success, false)
  }
})

test('validates application IDs, paginated lists, and decisions with a reason', () => {
  const applicationId = new Types.ObjectId().toHexString()
  assert.deepEqual(verificationApplicationIdParamSchema.parse({ applicationId }), { applicationId })
  assert.equal(verificationApplicationIdParamSchema.safeParse({ applicationId: 'bad-id' }).success, false)
  assert.deepEqual(listVerificationsQuerySchema.parse({}), { page: 1, limit: 12 })
  assert.deepEqual(reviewVerificationSchema.parse({ status: 'approved', reason: ' Documents reviewed ' }), {
    status: 'approved',
    reason: 'Documents reviewed',
  })
  for (const input of [
    { status: 'pending', reason: 'Checked' },
    { status: 'rejected', reason: ' ' },
    { status: 'rejected', reason: 'a'.repeat(1001) },
    { status: 'approved', reason: 'Checked', reviewerId: applicationId },
  ]) {
    assert.equal(reviewVerificationSchema.safeParse(input).success, false)
  }
})

test('supports legacy producers and gives submitted applications their own private record', async () => {
  const producer = new Producer({ name: { en: 'Example', ar: 'Example' }, city: 'Riyadh', status: 'approved' })
  await producer.validate()
  assert.equal(producer.verificationApplication, undefined)
  assert.equal(Producer.schema.path('verificationApplication').options.select, false)

  const withApplication = new Producer({
    name: producer.name,
    city: producer.city,
    verificationApplication: { details },
  })
  await withApplication.validate()
  const application = withApplication.toObject().verificationApplication
  assert.ok(application?._id instanceof Types.ObjectId)
  assert.notEqual(String(application._id), String(withApplication._id))
  assert.equal(application.status, 'pending')
  assert.ok(application.submittedAt instanceof Date)
  assert.equal(application.review, undefined)
  assert.equal(application.details.authorizationType, 'freelance')

  const review = { reviewerId: new Types.ObjectId(), reviewedAt: new Date(), reason: 'Verified' }
  withApplication.set('verificationApplication.review', review)
  await assert.rejects(withApplication.validate(), /pending application cannot have a review/)
  withApplication.set('verificationApplication.status', 'approved')
  await withApplication.validate()
  withApplication.set('verificationApplication.review', undefined)
  await assert.rejects(withApplication.validate(), /decided application requires a review/)
})
