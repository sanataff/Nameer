import { Types } from 'mongoose'
import { z } from 'zod'
import { ACCOUNT_STATUSES } from '../../models/User.js'
import { paginationQuery } from '../catalog/list-query.js'
import { businessProfileSchema } from './users.schema.js'

/**
 * Admin user management is limited to the two business roles. Admins are
 * platform staff, not suppliers or businesses, and are provisioned separately.
 */
const businessRoles = ['producer', 'cafe'] as const

export const listAdminUsersQuerySchema = z.strictObject({
  ...paginationQuery,
  role: z.enum(businessRoles).optional(),
  status: z.enum(ACCOUNT_STATUSES).optional(),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => value || undefined),
})

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersQuerySchema>

export const adminUserIdParamSchema = z.strictObject({
  userId: z.string().refine(Types.ObjectId.isValid, {
    message: 'Must be a valid MongoDB ObjectId',
  }),
})

const editableProfileSchema = businessProfileSchema
  .partial()
  .strict()
  .refine(
    (profile) => Object.keys(profile).length > 0,
    'Provide at least one editable profile field',
  )

export const updateAdminUserSchema = z
  .strictObject({
    role: z.enum(businessRoles).optional(),
    profile: editableProfileSchema.optional(),
  })
  .refine(
    (input) => input.role !== undefined || input.profile !== undefined,
    'Provide at least one editable field',
  )

export type UpdateAdminUserInput = z.infer<typeof updateAdminUserSchema>

export const updateAdminUserStatusSchema = z.strictObject({
  status: z.enum(ACCOUNT_STATUSES),
})

export type UpdateAdminUserStatusInput = z.infer<typeof updateAdminUserStatusSchema>
