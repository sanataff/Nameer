import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { Producer } from '../../models/Producer.js'
import { listProducersQuery } from './list-query.js'

export const producersRouter = Router()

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
