import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import type {
  ListAdminUsersQuery,
  UpdateAdminUserInput,
  UpdateAdminUserStatusInput,
} from './admin-users.schema.js'
import {
  listAdminUsers,
  updateAdminUser,
  updateAdminUserStatus,
} from './admin-users.service.js'

function getAuthenticatedUser(req: Express.Request) {
  const user = req.user

  if (!user) {
    throw ApiError.unauthorized()
  }

  return user
}

export const getAdminUsers: RequestHandler = async (req, res, next) => {
  try {
    const result = await listAdminUsers(req.query as unknown as ListAdminUsersQuery)
    res.set('Cache-Control', 'no-store').json(result)
  } catch (error) {
    next(error)
  }
}

export const patchAdminUser: RequestHandler<{ userId: string }> = async (req, res, next) => {
  try {
    const data = await updateAdminUser(
      req.params.userId,
      req.body as UpdateAdminUserInput,
    )
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (error) {
    next(error)
  }
}

export const patchAdminUserStatus: RequestHandler<{ userId: string }> = async (req, res, next) => {
  try {
    const admin = getAuthenticatedUser(req)
    const data = await updateAdminUserStatus(
      req.params.userId,
      admin.id,
      req.body as UpdateAdminUserStatusInput,
    )
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (error) {
    next(error)
  }
}
