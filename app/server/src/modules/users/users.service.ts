import { ApiError } from '../../lib/ApiError.js'
import { User } from '../../models/User.js'
import type { BusinessProfilePatch } from './users.schema.js'

export async function updateOwnBusinessProfile(
  user: NonNullable<Express.Request['user']>,
  profile: BusinessProfilePatch,
): Promise<unknown> {
  if (user.role !== 'cafe' && user.role !== 'producer') {
    throw ApiError.forbidden('This account does not have an editable business profile')
  }

  const updated = await User.findOneAndUpdate(
    { _id: user.id, role: user.role, status: 'active' },
    // Merge against the current stored profile, including when it starts as null.
    [{ $set: { profile: { $mergeObjects: ['$profile', { $literal: profile }] } } }],
    { new: true, updatePipeline: true, projection: { profile: 1 } },
  )

  if (!updated) {
    throw ApiError.conflict('Account changed before the update was applied', 'ACCOUNT_CHANGED')
  }

  return updated.profile
}
