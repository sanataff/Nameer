import { profile } from 'console'
import { ApiError } from '../../lib/ApiError.js'
import { Producer } from '../../models/Producer.js'
import { User, type UserDocument } from '../../models/User.js'
import type { CompleteProfileInput, PublicRole } from './auth.schema.js'

export interface ProvisionUserInput {
  clerkId: string
  email: string
  name: string
  role: PublicRole
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  )
}

/**
 * Creates the local application profile for a Clerk identity. Clerk remains the
 * source of identity; this record stores the role and account status.
 */
export async function provisionUser(input: ProvisionUserInput): Promise<UserDocument> {
  const clerkId = input.clerkId.trim()
  const email = input.email.trim().toLowerCase()
  const name = input.name.trim().slice(0, 80)

  if (!clerkId) {
    throw ApiError.unauthorized('Sign in required')
  }

  if (!email) {
    throw new ApiError(422, 'EMAIL_REQUIRED', 'A verified email address is required')
  }

  if (name.length < 2) {
    throw new ApiError(422, 'INVALID_NAME', 'A display name is required')
  }

  const [existingByClerk, existingByEmail] = await Promise.all([
    User.findOne({ clerkId }),
    User.findOne({ email }),
  ])

  if (existingByClerk) {
    throw ApiError.conflict('This account has already completed onboarding', 'ALREADY_ONBOARDED')
  }

  if (existingByEmail) {
    throw ApiError.conflict('This email is already linked to another account', 'EMAIL_IN_USE')
  }

  try {
    return await User.create({
      clerkId,
      email,
      name,
      role: input.role,
      status: 'active',
      lastLoginAt: new Date(),
    })
  } catch (error) {
    // The unique indexes are the final guard against two simultaneous requests.
    if (isDuplicateKeyError(error)) {
      throw ApiError.conflict('This account or email is already in use', 'ACCOUNT_EXISTS')
    }
    throw error
  }
}

/**
 * Saves the role-specific business profile after onboarding. The role must
 * match the local account so a café cannot submit producer licenses, etc.
 */
export async function completeProfile(
  clerkId: string,
  input: CompleteProfileInput,
): Promise<UserDocument> {
  const user = await User.findOne({ clerkId })

  if (!user) {
    throw ApiError.unauthorized('Account not provisioned', 'ACCOUNT_NOT_PROVISIONED')
  }

  if (user.status !== 'active') {
    throw ApiError.forbidden('Account is suspended', 'ACCOUNT_SUSPENDED')
  }

  if (user.role !== input.role) {
    throw ApiError.forbidden('Role does not match account role', 'ROLE_MISMATCH')
  }

  // TODO(F1.4): Keep the `Producer` collection in sync with the saved profile.
  //
  // `PATCH /auth/profile` currently writes the producer details to
  // `user.profile` only. The catalog (`GET /producers`, `GET /products`) reads
  // from the `Producer` collection, so a producer who finishes onboarding is
  // still invisible to buyers until a separate record exists.
  //
  // Hints:
  // - When `user.role === 'producer'`, upsert a `Producer` by `ownerId` using the
  //   saved profile: `businessName` -> `name` and `city` -> `city`. The
  //   `Producer` model has no phone/district/street fields today, so either
  //   extend it or keep those address details in `user.profile` and expose only
  //   the catalog fields publicly. Use `status: 'pending'` for new profiles;
  //   never copy a client-supplied status or rating.
  // - When a café completes its profile, do not touch `Producer`.
  // - `producerProfileSchema.businessName` is a single string but the `Producer`
  //   model stores `{ en, ar }`. Either duplicate the value for both languages
  //   or extend the profile schema with bilingual names; document the choice.
  // - If the user save and the producer upsert must both succeed, wrap them in a
  //   transaction (requires a MongoDB replica set) or handle partial failure.

if(user.role === 'producer'){
  const {businessName, city }= input.profile
await Producer.findOneAndUpdate(
    { ownerId: user._id },
    {
      $set: { name: { en: businessName, ar: businessName }, city },
      $setOnInsert: { ownerId: user._id, status: 'pending' },
    },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true },
  )

}

  user.profile = input.profile
  user.profileCompleted = true
  await user.save()

  return user
}
