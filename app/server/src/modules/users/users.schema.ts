import { z } from 'zod'
import { cafeProfileSchema } from '../auth/auth.schema.js'

// Both business roles use these same onboarding field constraints.
export const businessProfileSchema = cafeProfileSchema.pick({
  businessName: true,
  phone: true,
  city: true,
  district: true,
})

export const updateMeSchema = z.strictObject({
  profile: businessProfileSchema.partial().strict().refine(
    (profile) => Object.keys(profile).length > 0,
    'Provide at least one editable profile field',
  ),
})

export type BusinessProfilePatch = z.infer<typeof updateMeSchema>['profile']
