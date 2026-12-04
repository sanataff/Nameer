import { Router, type Request } from 'express'
import { ApiError } from '../../lib/ApiError.js'
import { requireRole, requireUser } from '../../middleware/auth.js'
import { validate } from '../../middleware/validate.js'
import {
  createBusinessOfferSchema,
  createBusinessRequestSchema,
  listBusinessRequestsQuery,
  requestIdParams,
  type CreateBusinessOfferInput,
  type CreateBusinessRequestInput,
} from './business-requests.schema.js'
import {
  createBusinessRequest,
  getBusinessRequest,
  listBusinessOffers,
  listBusinessRequests,
  submitBusinessOffer,
} from './business-requests.service.js'

export const businessRequestsRouter = Router()

type RequestIdParams = { requestId: string }

function userFor(req: Pick<Request, 'user'>) {
  if (!req.user) throw ApiError.unauthorized()
  return req.user
}

businessRequestsRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
}, requireUser)

businessRequestsRouter.get(
  '/',
  requireRole('cafe', 'producer'),
  validate({ query: listBusinessRequestsQuery }),
  async (req, res) => {
    res.json(await listBusinessRequests(userFor(req), listBusinessRequestsQuery.parse(req.query)))
  },
)

businessRequestsRouter.post(
  '/',
  requireRole('cafe'),
  validate({ body: createBusinessRequestSchema }),
  async (req, res) => {
    const data = await createBusinessRequest(userFor(req), req.body as CreateBusinessRequestInput)
    res.status(201).json({ data })
  },
)

businessRequestsRouter.get<RequestIdParams>(
  '/:requestId',
  requireRole('cafe', 'producer'),
  validate({ params: requestIdParams }),
  async (req, res) => {
    const data = await getBusinessRequest(userFor(req), req.params.requestId)
    res.json({ data })
  },
)

businessRequestsRouter.get<RequestIdParams>(
  '/:requestId/offers',
  requireRole('cafe'),
  validate({ params: requestIdParams, query: listBusinessRequestsQuery }),
  async (req, res) => {
    const query = listBusinessRequestsQuery.parse(req.query)
    res.json(await listBusinessOffers(userFor(req), req.params.requestId, query))
  },
)

businessRequestsRouter.post<RequestIdParams>(
  '/:requestId/offers',
  requireRole('producer'),
  validate({ params: requestIdParams, body: createBusinessOfferSchema }),
  async (req, res) => {
    const input = req.body as CreateBusinessOfferInput
    const { offer, created } = await submitBusinessOffer(userFor(req), req.params.requestId, input)
    res.status(created ? 201 : 200).json({ data: offer })
  },
)
