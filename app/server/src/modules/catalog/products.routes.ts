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

    // Product.producerId stores the producer's User id, so browse must filter
    // on the owner ids of approved producers rather than a product field.
    const approvedProducers = await Producer.find({ status: 'approved' })
      .select('ownerId city')
      .lean()

    const city = query.city?.toLowerCase()
    const visibleProducerIds = approvedProducers.flatMap((producer) =>
      producer.ownerId && (!city || producer.city.toLowerCase() === city)
        ? [producer.ownerId]
        : [],
    )

    const filter: QueryFilter<ProductDocument> = {
      availability: 'available',
      producerId: { $in: visibleProducerIds },
    }

    // The model has no text index, so search with a case-insensitive regex
    // over both localized names and descriptions.
    if (query.q) {
      const pattern = new RegExp(
        query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i',
      )
      filter.$or = [
        { 'name.en': pattern },
        { 'name.ar': pattern },
        { 'description.en': pattern },
        { 'description.ar': pattern },
      ]
    }
    if (query.category) filter.category = query.category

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
        availability: product.availability,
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
