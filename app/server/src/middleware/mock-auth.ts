import type { RequestHandler } from 'express'
import { ApiError } from '../lib/ApiError.js'
import { ROLES, type Role } from '../models/User.js'

export const MOCK_USER_ID_HEADER = 'x-mock-user-id'
export const MOCK_ROLE_HEADER = 'x-mock-role'
export const MOCK_EMAIL_HEADER = 'x-mock-email'
export const MOCK_NAME_HEADER = 'x-mock-name'
export const MOCK_PROFILE_COMPLETED_HEADER = 'x-mock-profile-completed'
export const MOCK_APPROVAL_STATUS_HEADER = 'x-mock-approval-status'

function isMockEnvironment(environment: string): boolean {
  return environment === 'development' || environment === 'test'
}

/**
 * Development/test-only authentication for protected API routes.
 *
 * Mock headers are intentionally separate from Authorization. Real Clerk auth
 * must be checked first by requireUser; this middleware only supplies an
 * identity when no real Clerk user is present.
 */
export function createMockRequireUser(environment: string): RequestHandler {
  return (req, _res, next) => {
    if (!isMockEnvironment(environment)) {
      next(ApiError.unauthorized('Sign in required'))
      return
    }

    const id = req.header(MOCK_USER_ID_HEADER)?.trim()
    const role = req.header(MOCK_ROLE_HEADER)?.trim()

    if (!id && !role) {
      next(ApiError.unauthorized(
        'Sign in required or provide development mock identity headers',
        'MOCK_AUTH_REQUIRED',
      ))
      return
    }

    if (!id) {
      next(ApiError.unauthorized('Mock user id is required', 'MOCK_AUTH_REQUIRED'))
      return
    }

    if (id.length > 128) {
      next(ApiError.badRequest('Mock user id must be 128 characters or fewer', 'INVALID_MOCK_USER_ID'))
      return
    }

    if (!role) {
      next(ApiError.unauthorized('Mock role is required', 'MOCK_AUTH_REQUIRED'))
      return
    }

    if (!ROLES.includes(role as Role)) {
      next(ApiError.badRequest(
        'Mock role must be one of: producer, cafe, admin',
        'INVALID_MOCK_ROLE',
      ))
      return
    }

    const profileCompletedHeader = req.header(MOCK_PROFILE_COMPLETED_HEADER)?.trim()
    let profileCompleted = false
    if (profileCompletedHeader !== undefined) {
      if (profileCompletedHeader !== 'true' && profileCompletedHeader !== 'false') {
        next(ApiError.badRequest(
          'Mock profile completion must be true or false',
          'INVALID_MOCK_PROFILE_COMPLETED',
        ))
        return
      }
      profileCompleted = profileCompletedHeader === 'true'
    }

    const email = req.header(MOCK_EMAIL_HEADER)?.trim() || `${id}@example.test`
    const name = req.header(MOCK_NAME_HEADER)?.trim() || `Mock ${role}`
    const approvalStatus = req.header(MOCK_APPROVAL_STATUS_HEADER)?.trim()

    if (
      approvalStatus !== undefined &&
      approvalStatus !== 'approved' &&
      approvalStatus !== 'pending' &&
      approvalStatus !== 'rejected'
    ) {
      next(ApiError.badRequest(
        'Mock approval status must be approved, pending, or rejected',
        'INVALID_MOCK_APPROVAL_STATUS',
      ))
      return
    }

    const profile =
      role === 'producer' && approvalStatus
        ? { approvalStatus }
        : null

    req.user = {
      id,
      clerkId: `mock:${id}`,
      email,
      name,
      role: role as Role,
      status: 'active',
      profile,
      profileCompleted,
    }

    next()
  }
}
