import { useCallback } from 'react'
import { useApi } from '@/lib/api'
import type { OrderStatus } from './orders'

export type DashboardAccountStatus = 'active' | 'suspended'

export interface AdminDashboardStore {
  id: string
  businessName: string | null
  role: 'producer' | 'cafe'
  status: DashboardAccountStatus
  createdAt: string
}

export interface AdminDashboardOrder {
  id: string
  cafeName: string | null
  status: OrderStatus
  totalAmount: number
  createdAt: string
}

export interface AdminDashboard {
  currency: 'SAR'
  totalAccounts: number
  approvedProducers: number
  pendingVerificationApplications: number
  totalOrders: number
  completedOrderValue: number
  accountCountsByStatus: Record<DashboardAccountStatus, number>
  orderCountsByStatus: Record<OrderStatus, number>
  recentStores: AdminDashboardStore[]
  recentOrders: AdminDashboardOrder[]
}

/**
 * Authenticated dashboard requests. `useApi` attaches the current Clerk token.
 */
export function useDashboardsApi() {
  const request = useApi()

  const getAdminDashboard = useCallback(async (): Promise<AdminDashboard> => {
    const response = await request<{ data: AdminDashboard }>('/dashboards/admin')
    return response.data
  }, [request])

  return { getAdminDashboard }
}
