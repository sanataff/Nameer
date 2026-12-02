import { useCallback } from 'react'
import { useApi } from '@/lib/api'

export type ProductCategory = 'sweets' | 'bakery' | 'savory' | 'beverages'

export type ProductAvailability = 'available' | 'unavailable'

/** Products need a label in both UI languages. */
export interface LocalizedText {
  en: string
  ar: string
}

export interface Product {
  id: string
  name: LocalizedText
  description: LocalizedText
  category: ProductCategory
  price: number
  quantity: number
  availability: ProductAvailability
  /** ISO timestamp used for the "Updated" column. */
  updatedAt: string
}

export type ProductInput = Omit<Product, 'id' | 'updatedAt'>

interface ProductResponse extends Product {
  createdAt?: string
}

interface ProductListResponse {
  data: ProductResponse[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

const PAGE_SIZE = 50

function mapProduct(response: ProductResponse): Product {
  return {
    id: response.id,
    name: response.name,
    description: response.description,
    category: response.category,
    price: response.price,
    quantity: response.quantity,
    // The API and UI share the same availability values.
    availability: response.availability,
    updatedAt: response.updatedAt,
  }
}

/**
 * Authenticated product operations for the supplier catalogue. `useApi`
 * attaches the current Clerk token to each request.
 */
export function useProductsApi() {
  const request = useApi()

  const listProducts = useCallback(async (): Promise<Product[]> => {
    const firstPage = await request<ProductListResponse>(
      `/product/me?page=1&limit=${PAGE_SIZE}`,
    )
    const products = [...firstPage.data]

    // The UI filters the complete supplier catalogue locally, so fetch each
    // server page rather than silently dropping products after the first 50.
    for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
      const nextPage = await request<ProductListResponse>(
        `/product/me?page=${page}&limit=${PAGE_SIZE}`,
      )
      products.push(...nextPage.data)
    }

    return products.map(mapProduct)
  }, [request])

  const createProduct = useCallback(
    async (input: ProductInput): Promise<Product> => {
      const response = await request<{ product: ProductResponse }>('/product', {
        method: 'POST',
        body: input,
      })
      return mapProduct(response.product)
    },
    [request],
  )

  const updateProduct = useCallback(
    async (id: string, input: Partial<ProductInput>): Promise<Product> => {
      const response = await request<{ product: ProductResponse }>(
        `/product/${encodeURIComponent(id)}`,
        { method: 'PATCH', body: input },
      )
      return mapProduct(response.product)
    },
    [request],
  )

  const setProductAvailability = useCallback(
    (id: string, availability: ProductAvailability) =>
      updateProduct(id, { availability }),
    [updateProduct],
  )

  const deleteProduct = useCallback(
    async (id: string): Promise<void> => {
      await request<{ deleted: true; id: string }>(
        `/product/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      )
    },
    [request],
  )

  return {
    listProducts,
    createProduct,
    updateProduct,
    setProductAvailability,
    deleteProduct,
  }
}
