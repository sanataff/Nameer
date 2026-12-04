import { useCallback } from 'react'
import { useApi } from '@/lib/api'

export type NotificationType =
  | 'order_placed'
  | 'order_accepted'
  | 'order_rejected'
  | 'order_preparing'
  | 'order_ready'
  | 'order_completed'
  | 'order_cancelled'
  | 'verification_submitted'
  | 'verification_approved'
  | 'verification_rejected'

export interface Notification {
  id: string
  type: NotificationType
  orderId: string | null
  verificationApplicationId: string | null
  createdAt: string
  readAt: string | null
}

export interface NotificationPage {
  data: Notification[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

const PAGE_SIZE = 12

/**
 * Authenticated notification operations use the current Clerk token via `useApi`.
 */
export function useNotificationsApi() {
  const request = useApi()

  const listNotifications = useCallback(
    async (page = 1, limit = PAGE_SIZE): Promise<NotificationPage> => {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      })
      return request<NotificationPage>(`/notifications?${query}`)
    },
    [request],
  )

  const markNotificationRead = useCallback(
    async (id: string): Promise<Notification> => {
      const response = await request<{ data: Notification }>(
        `/notifications/${encodeURIComponent(id)}/read`,
        { method: 'PATCH' },
      )
      return response.data
    },
    [request],
  )

  const markAllNotificationsRead = useCallback(async (): Promise<{ updatedCount: number }> => {
    const response = await request<{ data: { updatedCount: number } }>(
      '/notifications/read-all',
      { method: 'PATCH' },
    )
    return response.data
  }, [request])

  return {
    listNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  }
}
