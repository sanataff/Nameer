import { Types, type QueryFilter } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { User, type UserDocument } from '../../models/User.js'
import type {
  ListAdminUsersQuery,
  UpdateAdminUserInput,
  UpdateAdminUserStatusInput,
} from './admin-users.schema.js'
import { businessProfileSchema, type BusinessProfilePatch } from './users.schema.js'

/**
 * Admin user management deliberately covers suppliers and businesses only.
 * Admin accounts are platform staff and are provisioned separately.
 */
const BUSINESS_ROLES = ['producer', 'cafe'] as const

const adminUserProjection = '_id name email role status profile profileCompleted createdAt'

type AdminUserRow = Pick<
  UserDocument,
  '_id' | 'name' | 'email' | 'role' | 'status' | 'profile' | 'profileCompleted' | 'createdAt'
>

function toSafeProfile(profile: unknown): BusinessProfilePatch | null {
  if (typeof profile !== 'object' || profile === null || Array.isArray(profile)) {
    return null
  }

  const safe: BusinessProfilePatch = {}
  for (const key of businessProfileSchema.keyof().options) {
    const parsed = businessProfileSchema.shape[key].safeParse(
      (profile as Record<string, unknown>)[key],
    )
    if (parsed.success) safe[key] = parsed.data
  }

  return Object.keys(safe).length > 0 ? safe : null
}

function serializeAdminUser(user: AdminUserRow) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    profileCompleted: user.profileCompleted ?? false,
    createdAt: user.createdAt.toISOString(),
    profile: toSafeProfile(user.profile),
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildFilter({ role, status, q }: ListAdminUsersQuery): QueryFilter<UserDocument> {
  const filter: QueryFilter<UserDocument> = {
    role: role ?? { $in: [...BUSINESS_ROLES] },
  }

  if (status) filter.status = status

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    filter.$or = [{ name: pattern }, { email: pattern }]
  }

  return filter
}

export async function listAdminUsers(query: ListAdminUsersQuery) {
  const filter = buildFilter(query)
  const skip = (query.page - 1) * query.limit
  const total = await User.countDocuments(filter)

  const users = skip < total
    ? await User.find(filter)
      .select(adminUserProjection)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean()
    : []

  return {
    data: users.map((user) => serializeAdminUser(user as AdminUserRow)),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  }
}

export async function updateAdminUser(
  userId: string,
  input: UpdateAdminUserInput,
) {
  if (!Types.ObjectId.isValid(userId)) {
    throw ApiError.badRequest('user_id is invalid', 'INVALID_USER_ID')
  }

  const setStage: Record<string, unknown> = {}

  if (input.role !== undefined) {
    // Role changes do not migrate related Producer or café application data.
    // Keep this in mind before exposing role editing in the UI.
    setStage.role = input.role
  }

  if (input.profile !== undefined) {
    setStage.profile = {
      $mergeObjects: ['$profile', { $literal: input.profile }],
    }
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId, role: { $in: [...BUSINESS_ROLES] } },
    [{ $set: setStage }],
    { new: true, updatePipeline: true },
  )
    .select(adminUserProjection)
    .lean()

  if (!updated) {
    throw ApiError.notFound('User not found', 'USER_NOT_FOUND')
  }

  return serializeAdminUser(updated as AdminUserRow)
}

export async function updateAdminUserStatus(
  userId: string,
  actingAdminId: string,
  { status }: UpdateAdminUserStatusInput,
) {
  if (!Types.ObjectId.isValid(userId)) {
    throw ApiError.badRequest('user_id is invalid', 'INVALID_USER_ID')
  }

  if (userId === actingAdminId && status === 'suspended') {
    throw ApiError.conflict('You cannot suspend your own account', 'CANNOT_SUSPEND_SELF')
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId, role: { $in: [...BUSINESS_ROLES] } },
    { $set: { status } },
    { new: true, runValidators: true },
  )
    .select(adminUserProjection)
    .lean()

  if (!updated) {
    throw ApiError.notFound('User not found', 'USER_NOT_FOUND')
  }

  return serializeAdminUser(updated as AdminUserRow)
}
