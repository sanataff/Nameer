import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'

export const getMe: RequestHandler = (req, res) => {
  const user = req.user

  if (!user) {
    throw ApiError.unauthorized()
  }

  res.set('Cache-Control', 'no-store').json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      profileCompleted: user.profileCompleted,
    },
  })
}
