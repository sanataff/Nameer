import type { RequestHandler } from 'express'
import { getAuth } from '@clerk/express'
import { ApiError } from '../lib/ApiError.js'
import { User, type Role } from '../models/User.js'
import { createMockRequireUser } from './mock-auth.js'

/**
 * Verifies that the request has a valid Clerk session, but does not require a
 * local User. Use this for onboarding and any endpoint that must work before
 * the profile exists. Must run after clerkMiddleware().
 */
export const requireClerk: RequestHandler = (req, _res, next) => {
  const { userId } = getAuth(req)

  if (!userId) {
    next(ApiError.unauthorized('Sign in required'))
    return
  }

  req.clerkUserId = userId
  next()
}

/**
 * Verifies the Clerk session and attaches the matching local User to req.user.
 * Must run after clerkMiddleware().
 */
export const requireUser: RequestHandler = async (req, _res, next) => {
  try {
    const { userId } = getAuth(req)

    if (!userId) {
      createMockRequireUser(process.env.NODE_ENV ?? 'development')(req, _res, next)
      return
    }

    const user = await User.findOne({ clerkId: userId })

    if (!user) {
      throw ApiError.unauthorized('Account not provisioned', 'ACCOUNT_NOT_PROVISIONED')
    }
    if (user.status !== 'active') {
      throw ApiError.forbidden('Account is suspended', 'ACCOUNT_SUSPENDED')
    }

    req.user = {
      id: String(user._id),
      clerkId: user.clerkId,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      profile: user.profile ?? null,
      profileCompleted: user.profileCompleted ?? false,
    }

    next()
  } catch (error) {
    next(error)
  }
}

/**
 * Optionally attaches the authenticated user for public routes that expose
 * different fields or visibility to producers, cafés and admins.
 *
 * Missing authentication is allowed for anonymous access. Invalid identities
 * and account states remain subject to the normal auth errors.
 */
export const optionalUser: RequestHandler = async (req, _res, next) => {
  try {
    const { userId } = getAuth(req)

    if (userId) {
      const user = await User.findOne({ clerkId: userId })
      if (!user) {
        throw ApiError.unauthorized('Account not provisioned', 'ACCOUNT_NOT_PROVISIONED')
      }
      if (user.status !== 'active') {
        throw ApiError.forbidden('Account is suspended', 'ACCOUNT_SUSPENDED')
      }

      req.user = {
        id: String(user._id),
        clerkId: user.clerkId,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        profile: user.profile ?? null,
        profileCompleted: user.profileCompleted ?? false,
      }
      next()
      return
    }

    const mockEnvironment =
      process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'
    const hasMockIdentity =
      Boolean(req.header('x-mock-user-id')?.trim()) ||
      Boolean(req.header('x-mock-role')?.trim())

    if (mockEnvironment && hasMockIdentity) {
      createMockRequireUser(process.env.NODE_ENV ?? 'development')(req, _res, next)
      return
    }

    next()
  } catch (error) {
    next(error)
  }
}

/**
 * Allows only the given roles. Must run after requireUser.
 *
 * Usage:
 *   router.get('/admin', requireUser, requireRole('admin'), handler)
 *   router.post('/', requireUser, requireRole('producer', 'admin'), handler)
 */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(ApiError.unauthorized())
      return
    }

    if (!roles.includes(req.user.role)) {
      next(ApiError.forbidden('You do not have permission to perform this action'))
      return
    }

    next()
  }
}
