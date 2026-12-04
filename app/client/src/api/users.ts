/**
 * Local mock API for administrator user management.
 * Registration records are stored in this browser until a backend is available.
 *
 * // MOCK DATA: seeded users are fictional examples, not real accounts.
 */

export type UserRole = 'supplier' | 'cafe'
export type UserStatus = 'active' | 'unverified' | 'rejected' | 'banned'
export type CafeDocumentMimeType = 'application/pdf' | 'image/jpeg' | 'image/png'

export interface CafeApplicationDocument {
  fileName: string
  mimeType: CafeDocumentMimeType
  dataUrl: string
}

export interface CafeApplicationDetails {
  registeredBusinessName: string
  commercialRegistration: string
  vatNumber: string
  city: string
  district: string
  street: string
  buildingNumber: string
  postalCode: string
  shortAddress: string
  commercialRegistrationDocument: CafeApplicationDocument
  operatingLicenseDocument: CafeApplicationDocument
}

export interface LocalizedName {
  en: string
  ar: string
}

export interface ManagedUser {
  id: string
  name: LocalizedName
  email: string
  phone: string
  role: UserRole
  joinedAt: string
  status: UserStatus
  cafeApplication?: CafeApplicationDetails
}

export interface UserUpdate {
  name: LocalizedName
  email: string
  phone: string
  role: UserRole
  profile?: { phone: string }
}

export interface UserRegistration {
  name: string
  email: string
  phone: string
  role: UserRole
  cafeApplication?: CafeApplicationDetails
}

import { useCallback } from 'react'
import { useApi } from '@/lib/api'

export const USERS_STORAGE_KEY = 'nameer:admin-users:v1'

const SEED_USERS: ManagedUser[] = [
  {
    id: 'u-1001',
    name: { en: 'Layla Bakery', ar: 'مخبز ليلى' },
    email: 'layla@example.com',
    phone: '+966 59 987 2474',
    role: 'supplier',
    joinedAt: '2026-10-09T08:30:00.000Z',
    status: 'active',
  },
  {
    id: 'u-1002',
    name: { en: 'Mona Kitchen', ar: 'مطبخ منى' },
    email: 'mona@example.com',
    phone: '+966 59 944 5474',
    role: 'supplier',
    joinedAt: '2026-10-09T09:10:00.000Z',
    status: 'banned',
  },
  {
    id: 'u-1003',
    name: { en: 'OWL Cafe', ar: 'مقهى OWL' },
    email: 'owl@example.com',
    phone: '+966 55 201 3344',
    role: 'cafe',
    joinedAt: '2026-10-09T10:20:00.000Z',
    status: 'active',
  },
  {
    id: 'u-1004',
    name: { en: 'Hayat Cafe', ar: 'مقهى الحياة' },
    email: 'hayat@example.com',
    phone: '+966 59 987 2474',
    role: 'cafe',
    joinedAt: '2026-10-09T11:40:00.000Z',
    status: 'unverified',
  },
  {
    id: 'u-1005',
    name: { en: 'Layla Pastries', ar: 'حلويات ليلى' },
    email: 'pastries@example.com',
    phone: '+966 54 321 6754',
    role: 'supplier',
    joinedAt: '2026-10-10T07:15:00.000Z',
    status: 'active',
  },
]

export class UserEmailAlreadyExistsError extends Error {
  constructor() {
    super('A user with this email address already exists.')
    this.name = 'UserEmailAlreadyExistsError'
  }
}

function delay(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

function isLocalizedName(value: unknown): value is LocalizedName {
  return (
    typeof value === 'object' &&
    value !== null &&
    'en' in value &&
    typeof value.en === 'string' &&
    'ar' in value &&
    typeof value.ar === 'string'
  )
}

function isCafeApplicationDocument(value: unknown): value is CafeApplicationDocument {
  if (typeof value !== 'object' || value === null) return false
  if (
    !('fileName' in value) ||
    typeof value.fileName !== 'string' ||
    !('mimeType' in value) ||
    typeof value.mimeType !== 'string' ||
    !('dataUrl' in value) ||
    typeof value.dataUrl !== 'string'
  ) {
    return false
  }

  const allowedMimeTypes: readonly string[] = [
    'application/pdf',
    'image/jpeg',
    'image/png',
  ]
  return (
    allowedMimeTypes.includes(value.mimeType) &&
    value.dataUrl.startsWith(`data:${value.mimeType};base64,`)
  )
}

function isCafeApplicationDetails(value: unknown): value is CafeApplicationDetails {
  if (typeof value !== 'object' || value === null) return false
  return (
    'registeredBusinessName' in value &&
    typeof value.registeredBusinessName === 'string' &&
    'commercialRegistration' in value &&
    typeof value.commercialRegistration === 'string' &&
    'vatNumber' in value &&
    typeof value.vatNumber === 'string' &&
    'city' in value &&
    typeof value.city === 'string' &&
    'district' in value &&
    typeof value.district === 'string' &&
    'street' in value &&
    typeof value.street === 'string' &&
    'buildingNumber' in value &&
    typeof value.buildingNumber === 'string' &&
    'postalCode' in value &&
    typeof value.postalCode === 'string' &&
    'shortAddress' in value &&
    typeof value.shortAddress === 'string' &&
    'commercialRegistrationDocument' in value &&
    isCafeApplicationDocument(value.commercialRegistrationDocument) &&
    'operatingLicenseDocument' in value &&
    isCafeApplicationDocument(value.operatingLicenseDocument)
  )
}

function isManagedUser(value: unknown): value is ManagedUser {
  if (typeof value !== 'object' || value === null) return false
  if (
    'cafeApplication' in value &&
    value.cafeApplication !== undefined &&
    !isCafeApplicationDetails(value.cafeApplication)
  ) {
    return false
  }
  return (
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    isLocalizedName(value.name) &&
    'email' in value &&
    typeof value.email === 'string' &&
    'phone' in value &&
    typeof value.phone === 'string' &&
    'role' in value &&
    (value.role === 'supplier' || value.role === 'cafe') &&
    'joinedAt' in value &&
    typeof value.joinedAt === 'string' &&
    'status' in value &&
    (value.status === 'active' ||
      value.status === 'unverified' ||
      value.status === 'rejected' ||
      value.status === 'banned')
  )
}

function cloneUser(user: ManagedUser): ManagedUser {
  return {
    ...user,
    name: { ...user.name },
    ...(user.cafeApplication
      ? {
          cafeApplication: {
            ...user.cafeApplication,
            commercialRegistrationDocument: {
              ...user.cafeApplication.commercialRegistrationDocument,
            },
            operatingLicenseDocument: {
              ...user.cafeApplication.operatingLicenseDocument,
            },
          },
        }
      : {}),
  }
}

function cloneUsers(users: ManagedUser[]): ManagedUser[] {
  return users.map(cloneUser)
}

function readStoredUsers(): ManagedUser[] {
  const stored = window.localStorage.getItem(USERS_STORAGE_KEY)
  if (!stored) return cloneUsers(SEED_USERS)

  const parsed: unknown = JSON.parse(stored)
  if (!Array.isArray(parsed) || !parsed.every(isManagedUser)) {
    throw new Error('Stored administrator users are invalid.')
  }
  return cloneUsers(parsed)
}

function writeStoredUsers(users: ManagedUser[]) {
  try {
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users))
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === 'QuotaExceededError' ||
        error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
    ) {
      throw new UserStorageQuotaError()
    }
    throw error
  }
}

export class UserStorageQuotaError extends Error {
  constructor() {
    super('Browser storage is full.')
    this.name = 'UserStorageQuotaError'
  }
}

function assertUniqueEmail(email: string, exceptId?: string) {
  const normalizedEmail = email.trim().toLowerCase()
  const duplicate = readStoredUsers().some(
    (user) =>
      user.id !== exceptId && user.email.toLowerCase() === normalizedEmail,
  )
  if (duplicate) throw new UserEmailAlreadyExistsError()
}

export async function listUsers(): Promise<ManagedUser[]> {
  await delay(250)
  return readStoredUsers()
}

export async function createRegisteredUser(
  registration: UserRegistration,
): Promise<ManagedUser> {
  await delay(200)
  assertUniqueEmail(registration.email)

  const name = registration.name.trim()
  const user: ManagedUser = {
    ...registration,
    id: `u-${Date.now().toString(36)}`,
    name: { en: name, ar: name },
    email: registration.email.trim(),
    phone: registration.phone.trim(),
    joinedAt: new Date().toISOString(),
    status: 'unverified',
  }
  writeStoredUsers([user, ...readStoredUsers()])
  return cloneUser(user)
}

export async function updateUser(
  id: string,
  update: UserUpdate,
): Promise<ManagedUser> {
  await delay(200)
  assertUniqueEmail(update.email, id)

  const users = readStoredUsers()
  const index = users.findIndex((user) => user.id === id)
  if (index === -1) throw new Error(`Unknown user: ${id}`)

  const updated: ManagedUser = {
    ...users[index],
    ...update,
    email: update.email.trim(),
    phone: update.phone.trim(),
  }
  users[index] = updated
  writeStoredUsers(users)
  return cloneUser(updated)
}

export async function setUserStatus(
  id: string,
  status: UserStatus,
): Promise<ManagedUser> {
  await delay(200)
  const users = readStoredUsers()
  const index = users.findIndex((user) => user.id === id)
  if (index === -1) throw new Error(`Unknown user: ${id}`)

  const updated = { ...users[index], status }
  users[index] = updated
  writeStoredUsers(users)
  return cloneUser(updated)
}

interface ApiAdminUser {
  id: string
  name: string
  email: string
  role: 'producer' | 'cafe'
  status: 'active' | 'suspended'
  profileCompleted: boolean
  createdAt: string
  profile: Record<string, unknown> | null
}

function mapAdminUser(user: ApiAdminUser): ManagedUser {
  const profile = user.profile ?? {}
  return {
    id: user.id,
    name: { en: user.name, ar: user.name },
    email: user.email,
    phone: typeof profile.phone === 'string' ? profile.phone : '',
    role: user.role === 'producer' ? 'supplier' : 'cafe',
    joinedAt: user.createdAt,
    status: user.status === 'active' ? 'active' : 'banned',
  }
}

export function useUsersApi() {
  const request = useApi()

  const listAllUsers = useCallback(async (): Promise<ManagedUser[]> => {
    const first = await request<{
      data: ApiAdminUser[]
      meta: { page: number; limit: number; total: number; totalPages: number }
    }>('/admin/users?page=1&limit=50')
    const users = [...first.data]
    for (let page = 2; page <= first.meta.totalPages; page += 1) {
      const next = await request<{
        data: ApiAdminUser[]
        meta: { page: number; limit: number; total: number; totalPages: number }
      }>(`/admin/users?page=${page}&limit=50`)
      users.push(...next.data)
    }
    return users.map(mapAdminUser)
  }, [request])

  const updateUser = useCallback(async (
    id: string,
    input: UserUpdate,
  ): Promise<ManagedUser> => {
    const response = await request<{ data: ApiAdminUser }>(
      `/admin/users/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: {
          ...(input.role
            ? { role: input.role === 'supplier' ? 'producer' : 'cafe' }
            : {}),
          profile: {
            ...(input.name
              ? { businessName: input.name.ar || input.name.en }
              : {}),
            phone: input.profile?.phone ?? input.phone,
          },
        },
      },
    )
    return mapAdminUser(response.data)
  }, [request])

  const setUserStatus = useCallback(async (
    id: string,
    status: UserStatus,
  ): Promise<ManagedUser> => {
    if (status !== 'active' && status !== 'banned') {
      throw new Error('This account status is not supported.')
    }
    const response = await request<{ data: ApiAdminUser }>(
      `/admin/users/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: { status: status === 'banned' ? 'suspended' : 'active' },
      },
    )
    return mapAdminUser(response.data)
  }, [request])

  return { listAllUsers, updateUser, setUserStatus }
}
