import { z } from 'zod'

/**
 * The roles a user may choose for themselves. Admin is deliberately excluded:
 * it is assigned by an existing admin, never through onboarding.
 */
export const PUBLIC_ROLES = ['producer', 'cafe'] as const
export type PublicRole = (typeof PUBLIC_ROLES)[number]

/**
 * Body for POST /api/v1/auth/onboarding.
 *
 * Clerk owns identity fields (email, name, password, verification). The client
 * only chooses which kind of Nameer account to create.
 */
export const onboardingSchema = z.object({
  role: z.enum(PUBLIC_ROLES),
})

export type OnboardingInput = z.infer<typeof onboardingSchema>
