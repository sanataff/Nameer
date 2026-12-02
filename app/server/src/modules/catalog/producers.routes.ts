import { Router } from 'express'
import { isValidObjectId } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import { Producer, type ProducerDocument } from '../../models/Producer.js'
import { producerVerificationRouter } from '../verifications/verifications.routes.js'
import { listProducersQuery } from './list-query.js'
import {
  producerCatalogProfileSchema,
  type ProducerCatalogProfileInput,
} from './producers.schema.js'

/** Fields safe to expose on public producer responses. */
const publicSelect = 'name description city logoUrl rating status'

function emptyLocalizedText() {
  return { en: '', ar: '' }
}

function toPublicProfile(producer: ProducerDocument) {
  return {
    id: producer._id.toString(),
    name: producer.name,
    description: producer.description ?? emptyLocalizedText(),
    city: producer.city,
    ...(producer.logoUrl ? { logoUrl: producer.logoUrl } : {}),
    rating: producer.rating,
    verified: producer.status === 'approved',
  }
}

/** The owner may also see the review status that public callers cannot. */
function toOwnProfile(producer: ProducerDocument) {
  return { ...toPublicProfile(producer), status: producer.status }
}

export const producersRouter = Router()

producersRouter.use('/me', producerVerificationRouter)

/**
 * Returns the signed-in producer's own profile.
 *
 * `requireUser` verifies the Clerk session and loads `req.user`;
 * `requireRole('producer')` rejects other roles. Both are Express middleware,
 * so they are passed to the router instead of being called inside the handler.
 */
producersRouter.get(
  '/me/profile',
  requireUser,
  requireRole('producer'),
  async (req, res, next) => {
    try {
      const user = req.user

      if (!user) {
        throw ApiError.unauthorized('Sign in required')
      }

      const producer = await Producer.findOne({ ownerId: user.id })

      if (!producer) {
        throw ApiError.notFound(
          'Producer profile not found',
          'PRODUCER_PROFILE_NOT_FOUND',
        )
      }

      res.json({ data: toOwnProfile(producer) })
    } catch (error) {
      next(error)
    }
  },
)

/**
 * Creates or updates the signed-in producer's catalog profile.
 *
 * The document is keyed by `ownerId`, so upserting keeps one profile per owner.
 * New profiles start pending. Catalog edits preserve the existing verification
 * decision, and the request schema excludes verification fields.
 */
producersRouter.put(
  '/me/profile',
  requireUser,
  requireRole('producer'),
  validate({ body: producerCatalogProfileSchema }),
  async (req, res, next) => {
    try {
      const user = req.user

      if (!user) {
        throw ApiError.unauthorized('Sign in required')
      }

      const fields = req.body as ProducerCatalogProfileInput

      const producer = await Producer.findOneAndUpdate(
        { ownerId: user.id },
        {
          $set: fields,
          $setOnInsert: { ownerId: user.id, status: 'pending' },
        },
        {
          new: true,
          runValidators: true,
          upsert: true,
          setDefaultsOnInsert: true,
        },
      )

      if (!producer) {
        throw new ApiError(
          500,
          'PRODUCER_PROFILE_UPDATE_FAILED',
          'Producer profile could not be saved',
        )
      }

      res.json({ data: toOwnProfile(producer) })
    } catch (error) {
      next(error)
    }
  },
)

/**
 * Public producer detail. Only approved profiles are visible, matching
 * `GET /producers`. Register this after `/me/profile` so "me" is not treated as
 * a producer ID.
 */
producersRouter.get('/:producerId', async (req, res, next) => {
  try {
    const { producerId } = req.params

    if (!isValidObjectId(producerId)) {
      throw ApiError.notFound('Producer not found', 'PRODUCER_NOT_FOUND')
    }

    const producer = await Producer.findOne({
      _id: producerId,
      status: 'approved',
    }).select(publicSelect)

    if (!producer) {
      throw ApiError.notFound('Producer not found', 'PRODUCER_NOT_FOUND')
    }

    res.json({ data: toPublicProfile(producer) })
  } catch (error) {
    next(error)
  }
})

producersRouter.get(
  '/',
  validate({ query: listProducersQuery }),
  async (req, res) => {
    const query = listProducersQuery.parse(req.query)
    const filter = { status: 'approved' as const }
    const skip = (query.page - 1) * query.limit
    const [total, producers] = await Promise.all([
      Producer.countDocuments(filter),
      Producer.find(filter)
        .select('name description city logoUrl rating')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
    ])

    res.json({
      data: producers.map((producer) => ({
        id: producer._id.toString(),
        name: producer.name,
        description: producer.description ?? emptyLocalizedText(),
        city: producer.city,
        ...(producer.logoUrl ? { logoUrl: producer.logoUrl } : {}),
        rating: producer.rating,
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    })
  },
)
