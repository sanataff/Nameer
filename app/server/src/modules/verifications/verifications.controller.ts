import type { RequestHandler } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import type { ListVerificationsQuery, ReviewVerificationInput } from './verifications.schema.js'
import { getVerification, listVerifications, reviewVerification, submitVerification } from './verifications.service.js'

export const patchVerification: RequestHandler<{ applicationId: string }, unknown, ReviewVerificationInput> = async (req, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized()

    const data = await reviewVerification(req.params.applicationId, req.user.id, req.body)
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (error) {
    next(error)
  }
}

export const getVerificationDetail: RequestHandler<{ applicationId: string }> = async (req, res, next) => {
  try {
    const data = await getVerification(req.params.applicationId)
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (error) {
    next(error)
  }
}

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
