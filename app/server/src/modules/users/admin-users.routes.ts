import { Router } from 'express'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import {
  getAdminUsers,
  patchAdminUser,
  patchAdminUserStatus,
} from './admin-users.controller.js'
import {
  adminUserIdParamSchema,
  listAdminUsersQuerySchema,
  updateAdminUserSchema,
  updateAdminUserStatusSchema,
} from './admin-users.schema.js'

export const adminUsersRouter = Router()

adminUsersRouter.use(requireUser, requireRole('admin'))

adminUsersRouter.get(
  '/',
  validate({ query: listAdminUsersQuerySchema }),
  getAdminUsers,
)

adminUsersRouter.patch(
  '/:userId',
  validate({ params: adminUserIdParamSchema, body: updateAdminUserSchema }),
  patchAdminUser,
)

adminUsersRouter.patch(
  '/:userId/status',
  validate({ params: adminUserIdParamSchema, body: updateAdminUserStatusSchema }),
  patchAdminUserStatus,
)
