import { publicApi } from '@/lib/public-api'

export type ProductCategory = 'sweets' | 'bakery' | 'savory' | 'beverages'

export interface LocalizedText {
  en: string
  ar: string
}

export interface CatalogProduct {
  id: string
  name: LocalizedText
  description: LocalizedText
  category: ProductCategory
  price: number
  quantity: number
  availability: 'available' | 'unavailable'
  updatedAt: string
}

interface CatalogListResponse<T> {
  data: T[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface CatalogQuery {
  page?: number
  limit?: number
  q?: string
  category?: ProductCategory
  city?: string
  sort?: 'newest' | 'price_asc' | 'price_desc'
}

export function buildCatalogQuery(query: CatalogQuery) {
  const params = new URLSearchParams()
  params.set('page', String(query.page ?? 1))
  params.set('limit', String(query.limit ?? 12))
  if (query.q?.trim()) params.set('q', query.q.trim())
  if (query.category) params.set('category', query.category)
  if (query.city?.trim()) params.set('city', query.city.trim())
  if (query.sort) params.set('sort', query.sort)
  return params.toString()
}

export function listCatalogProducts(query: CatalogQuery = {}) {
  return publicApi<CatalogListResponse<CatalogProduct>>(
    `/products?${buildCatalogQuery(query)}`,
  )
}

export interface CatalogProducer {
  id: string
  name: LocalizedText
  description: LocalizedText
  city: string
  logoUrl?: string
  rating: number
}

export function listCatalogProducers(query: { page?: number; limit?: number } = {}) {
  const params = new URLSearchParams()
  params.set('page', String(query.page ?? 1))
  params.set('limit', String(query.limit ?? 12))
  return publicApi<CatalogListResponse<CatalogProducer>>(`/producers?${params.toString()}`)
}

export interface CatalogReview {
  id: string
  cafeId: string
  rating: number
  comment: string | null
  createdAt: string
}

export interface CatalogReviewQuery {
  page?: number
  limit?: number
}

export function listProductReviews(productId: string, query: CatalogReviewQuery = {}) {
  const params = new URLSearchParams()
  params.set('page', String(query.page ?? 1))
  params.set('limit', String(query.limit ?? 6))
  return publicApi<CatalogListResponse<CatalogReview>>(
    `/product/${encodeURIComponent(productId)}/reviews?${params.toString()}`,
  )
}
