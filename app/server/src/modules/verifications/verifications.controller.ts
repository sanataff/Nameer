import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import type { ListVerificationsQuery } from './verifications.schema.js'
import { listVerifications, submitVerification } from './verifications.service.js'

export const getVerifications: RequestHandler = async (req, res, next) => {
  try {
    const result = await listVerifications(req.query as unknown as ListVerificationsQuery)
    res.set('Cache-Control', 'no-store').json(result)
  } catch (error) {
    next(error)
  }
}

export const postVerification: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const data = await submitVerification(req.user, req.body)
    res.set('Cache-Control', 'no-store').status(201).json({ data })
  } catch (error) {
    next(error)
  }
}
