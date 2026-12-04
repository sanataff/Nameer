import { z } from 'zod'

const text = (max: number) => z.string().trim().min(1).max(max)

function localizedText(max: number) {
  const value = text(max)
  // Authored text is shown as entered in both locales unless translations are supplied.
  return z.union([value, z.strictObject({ en: value, ar: value })])
    .transform((input) => typeof input === 'string' ? { en: input, ar: input } : input)
}

const unitPrice = z.number().min(0.01).max(1_000_000).multipleOf(0.01)

export const createBusinessRequestSchema = z.strictObject({
  title: localizedText(120),
  description: localizedText(2000),
  product: localizedText(120),
  quantity: z.number().int().min(1).max(1_000_000),
  delivery: localizedText(160),
  location: localizedText(160),
  unitPrice,
})

export const createBusinessOfferSchema = z.strictObject({
  details: text(2000),
  unitPrice,
  deliveryDays: z.number().int().min(1).max(365),
  deliveryTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  providesDelivery: z.boolean(),
})

export const requestIdParams = z.strictObject({
  requestId: z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid MongoDB ObjectId'),
})

export const listBusinessRequestsQuery = z.strictObject({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
})

export type CreateBusinessRequestInput = z.output<typeof createBusinessRequestSchema>
export type CreateBusinessOfferInput = z.output<typeof createBusinessOfferSchema>
export type BusinessRequestsQuery = z.output<typeof listBusinessRequestsQuery>
