/**
 * Admin producer-verification API.
 *
 * Backend endpoints (implemented in `app/server/src/modules/verifications/`):
 *
 *   GET   /api/v1/admin/verifications?page=1&limit=50&status=
 *         -> { data: VerificationSummary[], meta: { page, limit, total, totalPages } }
 *
 *   GET   /api/v1/admin/verifications/:applicationId
 *         -> { data: VerificationDetail }
 *
 *   PATCH /api/v1/admin/verifications/:applicationId
 *         body: { status: 'approved' | 'rejected' }
 *         -> { data: VerificationReviewResult }
 *
 * The backend currently supports PRODUCER applications only. Approval and
 * rejection need no review reason; the server records the admin and timestamp.
 *
 * Account status (`active` / `suspended`) is separate from verification status
 * (`pending` / `approved` / `rejected`). Do not map one onto the other.
 */
import { useCallback } from 'react'
import { useApi } from '@/lib/api'

export type VerificationStatus = 'pending' | 'approved' | 'rejected'

export type VerificationDecision = Exclude<VerificationStatus, 'pending'>

export type VerificationDocumentMimeType =
  | 'application/pdf'
  | 'image/jpeg'
  | 'image/png'

export interface VerificationDocument {
  fileName: string
  mimeType: VerificationDocumentMimeType
  dataUrl: string
}

export interface VerificationProducer {
  id: string
  name: {
    en: string
    ar: string
  }
  city: string
}

export interface VerificationSummary {
  id: string
  producer: VerificationProducer
  status: VerificationStatus
  submittedAt: string
}

export interface VerificationDetails {
  authorizationType: string
  authorizationNumber: string
  authorizationExpiry: string
  authorizationDocument: VerificationDocument
  healthCertificateNumber: string
  healthCertificateExpiry: string
  healthCertificateDocument: VerificationDocument
}

export interface VerificationReview {
  reviewerId: string
  reviewedAt: string
  /** Present only on reviews created before reasons became optional. */
  reason?: string
}

export interface VerificationDetail extends VerificationSummary {
  details: VerificationDetails
  review: VerificationReview | null
}

export interface VerificationReviewInput {
  status: VerificationDecision
}

export interface VerificationReviewResult {
  id: string
  status: VerificationDecision
  review: VerificationReview
}

export interface VerificationListMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface VerificationListResponse {
  data: VerificationSummary[]
  meta: VerificationListMeta
}

export interface VerificationListQuery {
  page?: number
  limit?: number
  status?: VerificationStatus
}

const PAGE_SIZE = 50

function buildVerificationsQuery(query: VerificationListQuery): string {
  const params = new URLSearchParams()
  params.set('page', String(query.page ?? 1))
  params.set('limit', String(query.limit ?? 12))
  if (query.status) params.set('status', query.status)
  return params.toString()
}

/**
 * Authenticated admin-verification operations. `useApi` attaches the current
 * Clerk token to every request.
 */
export function useVerificationsApi() {
  const request = useApi()

  const listVerifications = useCallback(
    (query: VerificationListQuery = {}) =>
      request<VerificationListResponse>(
        `/admin/verifications?${buildVerificationsQuery(query)}`,
      ),
    [request],
  )

  const listAllVerifications = useCallback(
    async (status?: VerificationStatus) => {
      const firstPage = await listVerifications({
        page: 1,
        limit: PAGE_SIZE,
        status,
      })
      const applications = [...firstPage.data]

      for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
        const nextPage = await listVerifications({
          page,
          limit: PAGE_SIZE,
          status,
        })
        applications.push(...nextPage.data)
      }

      return applications
    },
    [listVerifications],
  )

  const getVerification = useCallback(
    async (applicationId: string) => {
      const response = await request<{ data: VerificationDetail }>(
        `/admin/verifications/${encodeURIComponent(applicationId)}`,
      )
      return response.data
    },
    [request],
  )

  const reviewVerification = useCallback(
    async (applicationId: string, input: VerificationReviewInput) => {
      const response = await request<{ data: VerificationReviewResult }>(
        `/admin/verifications/${encodeURIComponent(applicationId)}`,
        {
          method: 'PATCH',
          body: input,
        },
      )
      return response.data
    },
    [request],
  )

  return {
    listVerifications,
    listAllVerifications,
    getVerification,
    reviewVerification,
  }
}
