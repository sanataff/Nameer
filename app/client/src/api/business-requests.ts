import { useCallback, useEffect, useState } from 'react'
import { useApi } from '@/lib/api'
import type { LocalizedText } from '@/api/orders'

export type BusinessRequestInput = {
  title: string
  description: string
  product: string
  quantity: number
  delivery: string
  location: string
  unitPrice: number
}

export type BusinessRequest = {
  id: string
  business: LocalizedText
  title: LocalizedText
  description: LocalizedText
  product: LocalizedText
  quantity: number
  delivery: LocalizedText
  location: LocalizedText
  unitPrice: number
  createdAt: string
  hasSubmittedOffer: boolean
}

export type BusinessOfferInput = {
  details: string
  unitPrice: number
  deliveryDays: number
  deliveryTime: string
  providesDelivery: boolean
}

export type BusinessOffer = BusinessOfferInput & {
  id: string
  producerName: string
  createdAt: string
}

export type BusinessRequestsPage<T> = {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

const basePath = '/business-requests'

export function useBusinessRequestsApi() {
  const request = useApi()

  const listRequests = useCallback((page: number, signal: AbortSignal) =>
    request<BusinessRequestsPage<BusinessRequest>>(`${basePath}?page=${page}`, { signal }), [request])

  const getRequest = useCallback(async (id: string, signal: AbortSignal) => {
    const { data } = await request<{ data: BusinessRequest }>(`${basePath}/${encodeURIComponent(id)}`, { signal })
    return data
  }, [request])

  const publishRequest = useCallback(async (input: BusinessRequestInput) => {
    const { data } = await request<{ data: BusinessRequest }>(basePath, { method: 'POST', body: input })
    return data
  }, [request])

  const listOffers = useCallback((id: string, page: number, signal: AbortSignal) =>
    request<BusinessRequestsPage<BusinessOffer>>(
      `${basePath}/${encodeURIComponent(id)}/offers?page=${page}`, { signal },
    ), [request])

  const sendOffer = useCallback(async (id: string, input: BusinessOfferInput) => {
    const { data } = await request<{ data: BusinessOffer }>(`${basePath}/${encodeURIComponent(id)}/offers`, {
      method: 'POST',
      body: input,
    })
    return data
  }, [request])

  return { listRequests, getRequest, publishRequest, listOffers, sendOffer }
}

type PageState<T> =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; result: BusinessRequestsPage<T> }

export function useBusinessRequestsPage<T>(
  loadPage: (page: number, signal: AbortSignal) => Promise<BusinessRequestsPage<T>>,
) {
  const [{ page, attempt }, setQuery] = useState({ page: 1, attempt: 0 })
  const [state, setState] = useState<PageState<T>>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    loadPage(page, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setState({ status: 'ready', result })
      },
      () => {
        if (!controller.signal.aborted) setState({ status: 'error' })
      },
    )
    return () => controller.abort()
  }, [page, attempt, loadPage])

  function load(nextPage = page) {
    setState({ status: 'loading' })
    setQuery((current) => ({ page: nextPage, attempt: current.attempt + 1 }))
  }

  return { state, load }
}
