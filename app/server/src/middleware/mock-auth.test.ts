import assert from 'node:assert/strict'
import test from 'node:test'
import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { ApiError } from '../lib/ApiError.js'
import {
  createMockRequireUser,
  MOCK_APPROVAL_STATUS_HEADER,
  MOCK_PROFILE_COMPLETED_HEADER,
  MOCK_ROLE_HEADER,
  MOCK_USER_ID_HEADER,
} from './mock-auth.js'
import { requireRole } from './auth.js'

function createRequest(headers: Record<string, string> = {}): Request {
  return {
    header(name: string) {
      return headers[name.toLowerCase()]
    },
  } as Request
}

function runMiddleware(
  middleware: RequestHandler,
  request: Request,
): { error?: unknown; response?: Request } {
  let error: unknown
  middleware(request, {} as Response, ((nextError?: unknown) => {
    error = nextError
  }) as NextFunction)
  return { error, response: request }
}

test('accepts valid producer, cafe and admin identities', () => {
  for (const role of ['producer', 'cafe', 'admin']) {
    const request = createRequest({
      [MOCK_USER_ID_HEADER]: `mock-${role}-1`,
      [MOCK_ROLE_HEADER]: role,
    })
    const result = runMiddleware(createMockRequireUser('development'), request)

    assert.equal(result.error, undefined)
    assert.equal(request.user?.id, `mock-${role}-1`)
    assert.equal(request.user?.role, role)
    assert.equal(request.user?.status, 'active')
    assert.equal(request.user?.clerkId, `mock:mock-${role}-1`)
  }
})

test('supports multiple producer identities for ownership testing', () => {
  const first = createRequest({
    [MOCK_USER_ID_HEADER]: 'producer-a',
    [MOCK_ROLE_HEADER]: 'producer',
  })
  const second = createRequest({
    [MOCK_USER_ID_HEADER]: 'producer-b',
    [MOCK_ROLE_HEADER]: 'producer',
  })

  runMiddleware(createMockRequireUser('test'), first)
  runMiddleware(createMockRequireUser('test'), second)

  assert.notEqual(first.user?.id, second.user?.id)
  assert.equal(first.user?.role, 'producer')
  assert.equal(second.user?.role, 'producer')
})

test('returns 401 when mock identity headers are missing', () => {
  const result = runMiddleware(createMockRequireUser('development'), createRequest())

  assert.ok(result.error instanceof ApiError)
  assert.equal(result.error.statusCode, 401)
  assert.equal(result.error.code, 'MOCK_AUTH_REQUIRED')
})

test('rejects invalid role identifiers', () => {
  const request = createRequest({
    [MOCK_USER_ID_HEADER]: 'producer-1',
    [MOCK_ROLE_HEADER]: 'supplier',
  })
  const result = runMiddleware(createMockRequireUser('development'), request)

  assert.ok(result.error instanceof ApiError)
  assert.equal(result.error.statusCode, 400)
  assert.equal(result.error.code, 'INVALID_MOCK_ROLE')
})

test('rejects invalid profile-completed values', () => {
  const request = createRequest({
    [MOCK_USER_ID_HEADER]: 'producer-1',
    [MOCK_ROLE_HEADER]: 'producer',
    [MOCK_PROFILE_COMPLETED_HEADER]: 'yes',
  })
  const result = runMiddleware(createMockRequireUser('test'), request)

  assert.ok(result.error instanceof ApiError)
  assert.equal(result.error.statusCode, 400)
  assert.equal(result.error.code, 'INVALID_MOCK_PROFILE_COMPLETED')
})

test('requireRole reuses the future JWT-compatible req.user structure', () => {
  const request = createRequest({
    [MOCK_USER_ID_HEADER]: 'producer-1',
    [MOCK_ROLE_HEADER]: 'producer',
  })
  runMiddleware(createMockRequireUser('development'), request)

  const denied = runMiddleware(requireRole('admin'), request)
  assert.ok(denied.error instanceof ApiError)
  assert.equal(denied.error.statusCode, 403)

  const allowed = runMiddleware(requireRole('producer'), request)
  assert.equal(allowed.error, undefined)
})

test('production mock authentication fails closed', () => {
  const request = createRequest({
    [MOCK_USER_ID_HEADER]: 'admin-1',
    [MOCK_ROLE_HEADER]: 'admin',
  })
  const result = runMiddleware(createMockRequireUser('production'), request)

  assert.ok(result.error instanceof ApiError)
  assert.equal(result.error.statusCode, 401)
  assert.equal(request.user, undefined)
})

test('unrecognised environments mock authentication fails closed', () => {
  const request = createRequest({
    [MOCK_USER_ID_HEADER]: 'admin-1',
    [MOCK_ROLE_HEADER]: 'admin',
  })
  const result = runMiddleware(createMockRequireUser('staging'), request)

  assert.ok(result.error instanceof ApiError)
  assert.equal(result.error.statusCode, 401)
  assert.equal(request.user, undefined)
})

test('mock approved and unapproved producer profiles use the existing profile shape', () => {
  const approved = createRequest({
    [MOCK_USER_ID_HEADER]: 'producer-approved',
    [MOCK_ROLE_HEADER]: 'producer',
    [MOCK_APPROVAL_STATUS_HEADER]: 'approved',
  })
  runMiddleware(createMockRequireUser('test'), approved)
  assert.deepEqual(approved.user?.profile, { approvalStatus: 'approved' })

  const unapproved = createRequest({
    [MOCK_USER_ID_HEADER]: 'producer-unapproved',
    [MOCK_ROLE_HEADER]: 'producer',
    [MOCK_APPROVAL_STATUS_HEADER]: 'pending',
  })
  runMiddleware(createMockRequireUser('test'), unapproved)
  assert.deepEqual(unapproved.user?.profile, { approvalStatus: 'pending' })
})

test('rejects invalid mock approval statuses', () => {
  const request = createRequest({
    [MOCK_USER_ID_HEADER]: 'producer-1',
    [MOCK_ROLE_HEADER]: 'producer',
    [MOCK_APPROVAL_STATUS_HEADER]: 'unknown',
  })
  const result = runMiddleware(createMockRequireUser('development'), request)

  assert.ok(result.error instanceof ApiError)
  assert.equal(result.error.statusCode, 400)
  assert.equal(result.error.code, 'INVALID_MOCK_APPROVAL_STATUS')
})
