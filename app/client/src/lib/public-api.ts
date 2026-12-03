import { API_BASE_URL, ApiRequestError, type ApiErrorBody } from '@/lib/api'

export async function publicApi<T>(path: string): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`)
  const payload = (await response.json().catch(() => null)) as unknown

  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      payload as ApiErrorBody | null,
    )
  }

  return payload as T
}
