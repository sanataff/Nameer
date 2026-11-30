import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { Producer } from '../../models/Producer.js'
import { listProducersQuery } from './list-query.js'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { ApiError } from '../../lib/ApiError.js'
import { producerProfileSchema } from '../auth/auth.schema.js'
import { isValidObjectId } from 'mongoose'

/**
 * TODO(F1.4): Add the producer-owned profile routes and the public detail route.
 *
 * Missing from the board contract:
 *   GET /api/v1/producers/me/profile   -> requireUser + requireRole('producer')
 *   PUT /api/v1/producers/me/profile   -> requireUser + requireRole('producer')
 *   GET /api/v1/producers/:producerId  -> public
 *
 * Hints:
 * - Register `/me/profile` BEFORE `/:producerId`. Express matches in order, so
 *   `/:producerId` would otherwise capture the literal "me" request.
 * - PUT needs a zod body schema. Reuse or export the producer fields from
 *   `modules/auth/auth.schema.ts` (`producerProfileSchema`) so onboarding and
 *   profile edits cannot drift apart; run it through the shared `validate`
 *   middleware.
 * - Scope writes by the authenticated owner, e.g.
 *   `Producer.findOneAndUpdate({ ownerId: req.user.id }, { $set: ... }, { new: true, runValidators: true })`.
 *   Return 404 `PRODUCER_PROFILE_NOT_FOUND` when the caller has no profile.
 * - Ignore client-supplied `status`, `rating`, `email`, and
 *   `verificationDocuments`. Keep new or edited profiles at `status: 'pending'`
 *   so approval still gates product listings.
 * - The public GET must use `.select(...)` with public fields only and expose
 *   `verified: producer.status === 'approved'`. Decide in S0.2 whether an
 *   unapproved profile returns 404 or returns with `verified: false`, then apply
 *   the same rule in `GET /producers` (today that list hides non-approved rows).
 * - Match the existing `{ data }` / `{ error }` response shapes and document
 *   the contract in `app/server/README.md`.
 */
const toPublic = (p: any) => {
  const { status, ...rest } = p.toObject ? p.toObject() : p
  return { ...rest, verified: status === 'approved' }
}

const PUBLIC_FIELDS = 'name description location categories logoUrl rating status createdAt'
export const producersRouter = Router()
producersRouter.get(
  '/me/profile',
  requireUser, requireRole('producer'),

  async(req,res, next) =>{
    try{
      const producer = await Producer.findOne({ownerId: req.user?.id})    
      if(!producer){
        return res.status(404).json({
          error: { code: 'PRODUCER_PROFILE_NOT_FOUND', message: 'Producer profile not found' },
        })
      }
      return res.json({data: producer})

    }
    catch(error){
      next(error)
    }
  }

)
producersRouter.put(
  '/me/profile',
  requireUser,
  requireRole('producer'),
  validate({body : producerProfileSchema}), // adapt to validate({ body: schema }) if that's your signature
  async (req, res, next) => {
    try {
      // Whitelist: strip anything the client shouldn't control.
      const { status, rating, email, verificationDocuments, ownerId, ...fields } = req.body

      const producer = await Producer.findOneAndUpdate(
        { ownerId: req.user.id },
        { $set: { ...fields, status: 'pending' } }, // edits re-enter review
        { new: true, runValidators: true },
      )

      if (!producer) {
        return res.status(404).json({
          error: { code: 'PRODUCER_PROFILE_NOT_FOUND', message: 'Producer profile not found' },
        })
      }
      return res.json({ data: producer })
    } catch (err) {
      next(err)
    }
  },
)

// 2. Public detail
producersRouter.get('/:producerId', async (req, res, next) => {
  try {
    const { producerId } = req.params
    const notFound = () =>
      res.status(404).json({
        error: { code: 'PRODUCER_NOT_FOUND', message: 'Producer not found' },
      })

    if (!isValidObjectId(producerId)) return notFound() // avoid CastError -> 500

    const producer = await Producer.findById(producerId).select(PUBLIC_FIELDS)

    // S0.2 decision: hide non-approved, same rule as GET /producers.
    if (!producer || producer.status !== 'approved') return notFound()

    return res.json({ data: toPublic(producer) })
  } catch (err) {
    next(err)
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
        description: producer.description,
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
