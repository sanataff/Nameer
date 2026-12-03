import { useCallback } from 'react'
import { useApi } from '@/lib/api'

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'rejected'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled'

export type OrderPaymentMethod = 'mada' | 'cash'

export interface LocalizedText {
  en: string
  ar: string
}

export interface SupplierOrderItem {
  productId: string
  productName: LocalizedText
  quantity: number
  unitPrice: number
}

export interface SupplierOrder {
  id: string
  cafeId: string
  producerId: string
  items: SupplierOrderItem[]
  totalAmount: number
  address: string
  payment: OrderPaymentMethod
  deliveryAt: string | null
  note: LocalizedText | null
  status: OrderStatus
  createdAt: string
  updatedAt: string
}

type SupplierOrderResponse = SupplierOrder

interface SupplierOrderListResponse {
  data: SupplierOrderResponse[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

const PAGE_SIZE = 10

function mapOrder(response: SupplierOrderResponse): SupplierOrder {
  return {
    id: response.id,
    cafeId: response.cafeId,
    producerId: response.producerId,
    items: response.items,
    totalAmount: response.totalAmount,
    address: response.address,
    payment: response.payment,
    deliveryAt: response.deliveryAt,
    note: response.note,
    status: response.status,
    createdAt: response.createdAt,
    updatedAt: response.updatedAt,
  }
}

/** Authenticated order requests use the current Clerk token via `useApi`. */
export function useOrdersApi() {
  const request = useApi()

  const createOrder = useCallback(
    async (input: {
      items: Array<{ productId: string; quantity: number }>
      address: string
      payment: 'mada' | 'cash'
    }): Promise<SupplierOrder> => {
      const response = await request<{ data: SupplierOrderResponse }>('/orders', {
        method: 'POST',
        body: input,
      })
      return mapOrder(response.data)
    },
    [request],
  )

  const listSupplierOrders = useCallback(async (): Promise<SupplierOrder[]> => {
    const firstPage = await request<SupplierOrderListResponse>(
      `/orders?page=1&limit=${PAGE_SIZE}`,
    )
    const orders = [...firstPage.data]

    // Load every page because the supplier page applies search and filters locally.
    for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
      const nextPage = await request<SupplierOrderListResponse>(
        `/orders?page=${page}&limit=${PAGE_SIZE}`,
      )
      orders.push(...nextPage.data)
    }

    return orders.map(mapOrder)
  }, [request])

  const updateOrderStatus = useCallback(
    async (id: string, status: OrderStatus): Promise<SupplierOrder> => {
      const response = await request<{ data: SupplierOrderResponse }>(
        `/orders/${encodeURIComponent(id)}/status`,
        { method: 'PATCH', body: { status } },
      )
      return mapOrder(response.data)
    },
    [request],
  )

  const createOrderReview = useCallback(
    async (
      orderId: string,
      input: { rating: number; comment?: string },
    ): Promise<{ id: string }> => {
      const response = await request<{ data: { id: string } }>(
        `/orders/${encodeURIComponent(orderId)}/review`,
        { method: 'POST', body: input },
      )
      return response.data
    },
    [request],
  )

  return { createOrder, listSupplierOrders, updateOrderStatus, createOrderReview }
}

