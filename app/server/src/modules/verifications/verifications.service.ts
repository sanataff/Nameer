import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Producer } from '../../models/Producer.js'
import type { ProducerVerification } from '../../models/ProducerVerification.js'
import { producerVerificationDetailsSchema } from '../auth/auth.schema.js'
import { createNotification } from '../notifications/notifications.service.js'
import type { z } from 'zod'
import type { ListVerificationsQuery, ReviewVerificationInput, submitVerificationSchema } from './verifications.schema.js'

export async function reviewVerification(applicationId: string, adminId: string, { status, reason }: ReviewVerificationInput) {
  if (!Types.ObjectId.isValid(adminId)) {
    throw ApiError.badRequest('user_id is invalid', 'INVALID_USER_ID')
  }

  const id = new Types.ObjectId(applicationId)
  const reviewerId = new Types.ObjectId(adminId)
  const reviewedAt = new Date()
  const applicationFilter = { 'verificationApplication._id': id }
  const updated = await Producer.findOneAndUpdate(
    { ...applicationFilter, 'verificationApplication.status': 'pending' },
    {
      $set: {
        status,
        'verificationApplication.status': status,
        'verificationApplication.review': { reviewerId, reviewedAt, reason },
      },
    },
    { returnDocument: 'after', runValidators: true, projection: { ownerId: 1 } },
  )

  if (!updated) {
    if (!await Producer.exists(applicationFilter)) {
      throw ApiError.notFound('Verification application not found', 'VERIFICATION_APPLICATION_NOT_FOUND')
    }
    throw ApiError.conflict('Verification application already reviewed', 'VERIFICATION_REVIEW_CONFLICT')
  }

  const eventId = `verification:${id}:${status}`
  try {
    if (!updated.ownerId) throw new Error('Verification application has no producer owner')

    await createNotification({
      recipientId: updated.ownerId,
      eventId,
      type: `verification_${status}`,
      verificationApplicationId: id,
    })
  } catch {
    // The review has already been saved. Keep the successful review response.
    console.error(`[notifications] Could not save notification for ${eventId}`)
  }

  return {
    id: id.toHexString(),
    status,
    review: { reviewerId: reviewerId.toHexString(), reviewedAt: reviewedAt.toISOString(), reason },
  }
}

interface VerificationListRow {
  _id: Types.ObjectId
  name: { en: string; ar: string }
  city: string
  verificationApplication: Pick<ProducerVerification, '_id' | 'status' | 'submittedAt'>
}

interface VerificationDetailRow extends VerificationListRow {
  verificationApplication: ProducerVerification
}

function serializeSupportingDocument(document: ProducerVerification['details']['authorizationDocument']) {
  return { fileName: document.fileName, mimeType: document.mimeType, dataUrl: document.dataUrl }
}

export async function getVerification(applicationId: string) {
  // Aggregation selects just the fields needed by the admin detail response.
  const [row] = await Producer.aggregate<VerificationDetailRow>([
    { $match: { 'verificationApplication._id': new Types.ObjectId(applicationId) } },
    { $limit: 1 },
    {
      $project: {
        _id: 1,
        'name.en': 1,
        'name.ar': 1,
        city: 1,
        'verificationApplication._id': 1,
        'verificationApplication.status': 1,
        'verificationApplication.submittedAt': 1,
        'verificationApplication.details.authorizationType': 1,
        'verificationApplication.details.authorizationNumber': 1,
        'verificationApplication.details.authorizationExpiry': 1,
        'verificationApplication.details.authorizationDocument.fileName': 1,
        'verificationApplication.details.authorizationDocument.mimeType': 1,
        'verificationApplication.details.authorizationDocument.dataUrl': 1,
        'verificationApplication.details.healthCertificateNumber': 1,
        'verificationApplication.details.healthCertificateExpiry': 1,
        'verificationApplication.details.healthCertificateDocument.fileName': 1,
        'verificationApplication.details.healthCertificateDocument.mimeType': 1,
        'verificationApplication.details.healthCertificateDocument.dataUrl': 1,
        'verificationApplication.review.reviewedAt': 1,
        'verificationApplication.review.reviewerId': 1,
        'verificationApplication.review.reason': 1,
      },
    },
  ])

  if (!row) throw ApiError.notFound('Verification application not found', 'VERIFICATION_APPLICATION_NOT_FOUND')

  const { _id, name, city, verificationApplication: application } = row
  const { details, review } = application
  return {
    id: application._id.toHexString(),
    producer: { id: _id.toHexString(), name: { en: name.en, ar: name.ar }, city },
    status: application.status,
    submittedAt: application.submittedAt.toISOString(),
    details: {
      authorizationType: details.authorizationType,
      authorizationNumber: details.authorizationNumber,
      authorizationExpiry: details.authorizationExpiry,
      authorizationDocument: serializeSupportingDocument(details.authorizationDocument),
      healthCertificateNumber: details.healthCertificateNumber,
      healthCertificateExpiry: details.healthCertificateExpiry,
      healthCertificateDocument: serializeSupportingDocument(details.healthCertificateDocument),
    },
    review: review ? {
      reviewedAt: review.reviewedAt.toISOString(),
      reviewerId: review.reviewerId.toHexString(),
      reason: review.reason,
    } : null,
  }
}

export async function listVerifications({ page, limit, status }: ListVerificationsQuery) {
  const filter = {
    'verificationApplication._id': { $exists: true },
    ...(status ? { 'verificationApplication.status': status } : {}),
  }
  const skip = (page - 1) * limit
  const total = await Producer.countDocuments(filter)
  const rows = skip < total
    ? await Producer.aggregate<VerificationListRow>([
      { $match: filter },
      { $sort: { 'verificationApplication.submittedAt': -1, 'verificationApplication._id': -1 } },
      { $skip: skip },
      { $limit: limit },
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
    : []

  return {
    data: rows.map(({ _id, name, city, verificationApplication }) => ({
      id: verificationApplication._id.toHexString(),
      producer: { id: _id.toHexString(), name: { en: name.en, ar: name.ar }, city },
      status: verificationApplication.status,
      submittedAt: verificationApplication.submittedAt.toISOString(),
    })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

export async function submitVerification(
  user: Pick<NonNullable<Express.Request['user']>, 'id' | 'profile'>,
  details?: z.infer<typeof submitVerificationSchema>,
) {
  if (!Types.ObjectId.isValid(user.id)) {
    throw ApiError.badRequest('user_id is invalid', 'INVALID_USER_ID')
  }

  const ownerId = new Types.ObjectId(user.id)
let snapshot = details

if (snapshot == null) {
  const result = producerVerificationDetailsSchema.safeParse(user.profile)

  if (!result.success) {
    throw ApiError.badRequest(
      'Please complete your onboarding profile or provide all required verification details.',
      'INCOMPLETE_VERIFICATION_DETAILS'
    )
  }

  snapshot = result.data
}
    const application = {
    _id: new Types.ObjectId(),
    status: 'pending' as const,
    submittedAt: new Date(),
    details: snapshot,
  }

  // Match the current application in the write so only one concurrent submission can win.
  const updated = await Producer.findOneAndUpdate(
    {
      ownerId,
      status: { $ne: 'approved' },
      $or: [
        { verificationApplication: null },
        { 'verificationApplication.status': 'rejected' },
      ],
    },
    { $set: { verificationApplication: application, status: 'pending' } },
    { returnDocument: 'after', runValidators: true, projection: { _id: 1 } },
  )

  if (!updated) {
    if (!await Producer.exists({ ownerId })) {
      throw ApiError.notFound('Producer profile not found', 'PRODUCER_PROFILE_NOT_FOUND')
    }
    throw ApiError.conflict('A pending or approved verification already exists', 'VERIFICATION_SUBMISSION_CONFLICT')
  }

  return {
    id: application._id.toHexString(),
    status: application.status,
    submittedAt: application.submittedAt.toISOString(),
  }
}
