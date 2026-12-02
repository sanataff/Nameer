import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import { submitVerification } from './verifications.service.js'

export const postVerification: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const data = await submitVerification(req.user, req.body)
    res.set('Cache-Control', 'no-store').status(201).json({ data })
  } catch (error) {
    next(error)
  }
}
