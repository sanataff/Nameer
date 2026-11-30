import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import { businessProfileSchema, type BusinessProfilePatch } from './users.schema.js'
import { updateOwnBusinessProfile } from './users.service.js'

function getAuthenticatedUser(req: Express.Request) {
  const user = req.user

  if (!user) {
    throw ApiError.unauthorized()
  }

  return user
}

function toMeResponse(user: NonNullable<Express.Request['user']>) {
  let profile: BusinessProfilePatch | null = null

  if ((user.role === 'cafe' || user.role === 'producer') && user.profile != null) {
    const stored = user.profile

    if (typeof stored === 'object' && !Array.isArray(stored)) {
      profile = {}
      for (const key of businessProfileSchema.keyof().options) {
        const field = businessProfileSchema.shape[key].safeParse(
          (stored as Record<string, unknown>)[key],
        )
        if (field.success) profile[key] = field.data
      }
    }
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      profileCompleted: user.profileCompleted,
      profile,
    },
  }
}

export const getMe: RequestHandler = (req, res) => {
  const user = getAuthenticatedUser(req)
  res.set('Cache-Control', 'no-store').json(toMeResponse(user))
}

export const patchMe: RequestHandler = async (req, res) => {
  const user = getAuthenticatedUser(req)
  const profile = await updateOwnBusinessProfile(user, req.body.profile)
  res.set('Cache-Control', 'no-store').json(toMeResponse({ ...user, profile }))
}
