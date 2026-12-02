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

/**
 * Uploaded verification documents are sent as data URLs. The 2 MB string cap
 * keeps two documents under the API's JSON body limit while still allowing a
 * 1 MB file once base64 expansion is accounted for.
 */
const documentSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  dataUrl: z.string().min(1).max(2_000_000),
})

const baseProfileSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(1).max(30),
  city: z.string().trim().min(1).max(80),
  district: z.string().trim().min(1).max(80),
  street: z.string().trim().min(1).max(120),
  buildingNumber: z.string().trim().min(1).max(20),
  postalCode: z.string().trim().min(1).max(20),
  shortAddress: z.string().trim().max(120).optional().default(''),
  vatNumber: z.string().trim().max(30).optional().default(''),
})

export const producerVerificationDetailsSchema = z.object({
  authorizationType: z.string().trim().min(1).max(50),
  authorizationNumber: z.string().trim().min(1).max(80),
  authorizationExpiry: z.string().trim().min(1).max(30),
  authorizationDocument: documentSchema,
  healthCertificateNumber: z.string().trim().min(1).max(80),
  healthCertificateExpiry: z.string().trim().min(1).max(30),
  healthCertificateDocument: documentSchema,
})

/**
 * Producer onboarding/business profile used by PATCH /api/v1/auth/profile.
 *
 * The public catalog profile (name, description, city, logoUrl) is a separate
 * shape validated by `modules/catalog/producers.schema.ts`. Do not reuse this
 * schema for `PUT /producers/me/profile`: most fields here are not part of the
 * Producer document and would be silently dropped by Mongoose.
 */
export const producerProfileSchema = baseProfileSchema.extend(producerVerificationDetailsSchema.shape)

export const cafeProfileSchema = baseProfileSchema.extend({
  registeredBusinessName: z.string().trim().min(2).max(120),
  commercialRegistration: z.string().trim().min(1).max(50),
  commercialRegistrationDocument: documentSchema,
  operatingLicenseDocument: documentSchema,
})

/**
 * Body for PATCH /api/v1/auth/profile. The role is sent explicitly so the
 * schema can validate the correct role-specific shape; the service also checks
 * that it matches the local account role.
 */
export const completeProfileSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('producer'),
    profile: producerProfileSchema,
  }),
  z.object({
    role: z.literal('cafe'),
    profile: cafeProfileSchema,
  }),
])

export type CompleteProfileInput = z.infer<typeof completeProfileSchema>
