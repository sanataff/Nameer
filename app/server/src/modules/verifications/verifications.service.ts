import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Producer } from '../../models/Producer.js'
import { producerVerificationDetailsSchema } from '../auth/auth.schema.js'
import type { z } from 'zod'
import type { submitVerificationSchema } from './verifications.schema.js'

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
