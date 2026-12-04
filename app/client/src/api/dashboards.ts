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

export interface CafeDashboard {
  currency: 'SAR'
  activeOrderCount: number
  recentActiveOrders: Array<{
    id: string
    createdAt: string
    status: OrderStatus
    totalAmount: number
    producerName: { en: string; ar: string } | null
  }>
  recentPastOrders: Array<{
    id: string
    createdAt: string
    status: OrderStatus
    totalAmount: number
    producerName: { en: string; ar: string } | null
  }>
}

export interface ProducerDashboard {
  businessName: { en: string; ar: string } | null
  currency: 'SAR'
  reportingPeriod: { timeZone: string; start: string; end: string }
  monthlyRevenue: number
  completedOrdersThisMonth: number
  revenueChangePercent: number | null
  salesByDay: Array<{ date: string; amount: number }>
  monthlyTarget: number | null
  recentProducts: Array<{
    id: string
    name: { en: string; ar: string } | null
    category: 'sweets' | 'bakery' | 'savory' | 'beverages'
    price: number
    quantity: number
    availability: 'available' | 'unavailable'
  }>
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

  const getCafeDashboard = useCallback(async (): Promise<CafeDashboard> => {
    const response = await request<{ data: CafeDashboard }>('/dashboards/cafe')
    return response.data
  }, [request])

  const getProducerDashboard = useCallback(async (): Promise<ProducerDashboard> => {
    const response = await request<{ data: ProducerDashboard }>('/dashboards/producer')
    return response.data
  }, [request])

  return { getAdminDashboard, getCafeDashboard, getProducerDashboard }
}
