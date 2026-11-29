import { Router } from 'express'
import type { QueryFilter } from 'mongoose'
import { validate } from '../../middleware/validate.js'
import { Product, type ProductDocument } from '../../models/Product.js'
import { Producer } from '../../models/Producer.js'
import { listProductsQuery } from './list-query.js'

const productSorts = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { rating: -1, createdAt: -1 },
} as const

export const productsRouter = Router()

productsRouter.get(
  '/',
  validate({ query: listProductsQuery }),
  async (req, res) => {
    const query = listProductsQuery.parse(req.query)
    const filter: QueryFilter<ProductDocument> = {
      isAvailable: true,
      producerStatus: 'approved',
    }

    if (query.q) filter.$text = { $search: query.q }
    if (query.category) filter.category = query.category

    if (query.city) {
      const producers = await Producer.find({
        status: 'approved',
        city: new RegExp(`^${query.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      })
        .select('_id')
        .lean()

      filter.producerId = { $in: producers.map((producer) => producer._id) }
    }

    const skip = (query.page - 1) * query.limit
    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .sort(productSorts[query.sort])
        .skip(skip)
        .limit(query.limit)
        .lean(),
    ])

    res.json({
      data: products.map((product) => ({
        id: product._id.toString(),
        name: product.name,
        description: product.description,
        category: product.category,
        price: product.price,
        quantity: product.quantity,
        availability: product.isAvailable ? 'available' : 'unavailable',
        updatedAt: product.updatedAt.toISOString(),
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
