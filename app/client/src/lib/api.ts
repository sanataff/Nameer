import { useAuth } from '@clerk/react-router'
import { useCallback } from 'react'

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()
export const API_BASE_URL = (configuredApiUrl || '/api/v1').replace(/\/+$/, '')

/** Roles stored in MongoDB. The UI may label `producer` as "supplier". */
export type ApiRole = 'producer' | 'cafe' | 'admin'

export type ApiUserStatus = 'active' | 'suspended'

export interface ApiUser {
  id: string
  clerkId: string
  email: string
  name: string
  role: ApiRole
  status: ApiUserStatus
  profileCompleted?: boolean
  profile?: Record<string, unknown> | null
  createdAt?: string
  updatedAt?: string
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: unknown
    requestId?: string
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  /** JSON-serializable request body. */
  body?: unknown
}

export class ApiRequestError extends Error {
  readonly status: number
  readonly body: ApiErrorBody | null

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.error.message ?? `Request failed (${status})`)
    this.name = 'ApiRequestError'
    this.status = status
    this.body = body
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false
  }

  const error = value.error
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  )
}

/**
 * Returns a stable request function that attaches the current Clerk session
 * token. Components should call it from effects or event handlers, not during
 * render.
 */
export function useApi() {
  const { getToken } = useAuth()

  return useCallback(async function request<T>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    const token = await getToken()

    if (!token) {
      throw new ApiRequestError(401, {
        error: { code: 'UNAUTHORIZED', message: 'Sign in required' },
      })
    }

    const { body: requestBody, headers: requestHeaders, ...rest } = options
    const headers = new Headers(requestHeaders)
    headers.set('Authorization', `Bearer ${token}`)

    let body: BodyInit | undefined
    if (requestBody !== undefined) {
      headers.set('Content-Type', 'application/json')
      body = JSON.stringify(requestBody)
    }

    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      ...rest,
      headers,
      body,
    })

    const payload = (await response.json().catch(() => null)) as unknown

    if (!response.ok) {
      throw new ApiRequestError(response.status, isApiErrorBody(payload) ? payload : null)
    }

    return payload as T
  }, [getToken])
}
