import { z } from 'zod'

const localizedText = z.object({
  en: z.string().trim().min(1).max(120),
  ar: z.string().trim().min(1).max(120),
})

/**
 * Body for PUT /api/v1/producers/me/profile.
 *
 * This is the public catalog profile, not the onboarding/business profile in
 * `modules/auth/auth.schema.ts`. Keeping them separate matters: the onboarding
 * shape (`businessName`, licenses, address) does not match the `Producer`
 * document, and Mongoose strict mode silently drops unknown fields. Using that
 * schema here made PUT succeed while changing nothing.
 *
 * Server-owned fields (`ownerId`, `status`, `rating`, `email`,
 * `verificationDocuments`) are deliberately absent. Zod strips unknown keys, so
 * a client cannot set them through this route.
 */
export const producerCatalogProfileSchema = z.object({
  name: localizedText,
  description: localizedText,
  city: z.string().trim().min(1).max(80),
  logoUrl: z.string().trim().max(500).optional(),
})

export type ProducerCatalogProfileInput = z.infer<typeof producerCatalogProfileSchema>
