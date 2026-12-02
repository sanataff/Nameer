import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Producer } from '../../models/Producer.js'
import type { ProducerVerification } from '../../models/ProducerVerification.js'
import { producerVerificationDetailsSchema } from '../auth/auth.schema.js'
import type { z } from 'zod'
import type { ListVerificationsQuery, submitVerificationSchema } from './verifications.schema.js'

interface VerificationListRow {
  _id: Types.ObjectId
  name: { en: string; ar: string }
  city: string
  verificationApplication: Pick<ProducerVerification, '_id' | 'status' | 'submittedAt'>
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
  const snapshot = details ?? producerVerificationDetailsSchema.parse(user.profile)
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
