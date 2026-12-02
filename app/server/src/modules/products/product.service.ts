import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Producer } from '../../models/Producer.js'
import { Product } from '../../models/Product.js'
import type {
  CreateProductInput,
  UpdateProductInput,
} from './product.schema.js'

export interface ProductRequestUser {
  id: string
  role: 'producer' | 'cafe' | 'admin'
  profile: unknown
  profileCompleted: boolean
  status: 'active' | 'suspended'
}

export interface ProductListPagination {
  page: number
  limit: number
}

async function isProducerApproved(ownerId: string | Types.ObjectId): Promise<boolean> {
  if (!Types.ObjectId.isValid(ownerId)) return false
  return Boolean(await Producer.exists({ ownerId, status: 'approved' }))
}

function serializeProduct(product: {
  toJSON: () => object
}): object {
  return product.toJSON()
}

export async function getVisibleProduct(
  productId: string,
  viewer?: ProductRequestUser,
) {
  const product = await findProductById(productId)

  if (viewer?.role === 'producer') {
    if (String(product.producerId) !== viewer.id) {
      throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND')
    }
  } else if (
    viewer?.role !== 'admin' &&
    (
      product.availability !== 'available' ||
      !await isProducerApproved(product.producerId)
    )
  ) {
    // Direct public detail must enforce the same approval gate as catalogue browse.
    throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND')
  }

  return product
}

export async function listProductsForProducer(
  producer: ProductRequestUser,
  { page, limit }: ProductListPagination,
) {
  if (producer.role !== 'producer') {
    throw ApiError.forbidden('Only producer accounts can list their products')
  }
  if (!Types.ObjectId.isValid(producer.id)) {
    throw ApiError.badRequest(
      'Producer ID must be a valid MongoDB ObjectId',
      'INVALID_PRODUCER_ID',
    )
  }

  const filter = { producerId: new Types.ObjectId(producer.id) }
  const skip = (page - 1) * limit
  const [total, products] = await Promise.all([
    Product.countDocuments(filter),
    Product.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
  ])

  return {
    data: products.map(serializeProduct),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

async function findProductById(productId: string) {
  if (!Types.ObjectId.isValid(productId)) {
    throw ApiError.badRequest(
      'productId must be a valid MongoDB ObjectId',
      'INVALID_PRODUCT_ID',
    )
  }

  const product = await Product.findById(productId)
  if (!product) {
    throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND')
  }

  return product
}

async function findOwnedProduct(
  productId: string,
  producer: ProductRequestUser,
) {
  const product = await findProductById(productId)
  if (String(product.producerId) !== producer.id) {
    throw ApiError.forbidden(
      'You do not own this product',
      'PRODUCT_OWNER_MISMATCH',
    )
  }

  return product
}

export async function createProduct(
  input: CreateProductInput,
  producer: ProductRequestUser,
): Promise<object> {
  if (producer.role !== 'producer' || producer.status !== 'active' || !await isProducerApproved(producer.id)) {
    throw ApiError.forbidden(
      'The producer profile must be approved before publishing products',
      'PRODUCER_NOT_APPROVED',
    )
  }

  const product = await Product.create({
    ...input,
    producerId: new Types.ObjectId(producer.id),
  })

  return serializeProduct(product)
}

export async function getProductById(
  productId: string,
  viewer?: ProductRequestUser,
): Promise<object> {
  const product = await getVisibleProduct(productId, viewer)
  return serializeProduct(product)
}

export async function updateProduct(
  productId: string,
  input: UpdateProductInput,
  producer: ProductRequestUser,
): Promise<object> {
  if (producer.role !== 'producer') {
    throw ApiError.forbidden('Only producer accounts can update products')
  }

  const product = await findOwnedProduct(productId, producer)
  const targetAvailability = input.availability ?? product.availability

  // Availability is the publication-facing sellability field until a separate
  // publication-status field is agreed. An unapproved producer must not make
  // or keep a listing available.
  if (
    targetAvailability === 'available' &&
    (producer.status !== 'active' || !await isProducerApproved(producer.id))
  ) {
    throw ApiError.forbidden(
      'The producer profile must be approved before publishing products',
      'PRODUCER_NOT_APPROVED',
    )
  }

  for (const [field, value] of Object.entries(input)) {
    ;(product as unknown as Record<string, unknown>)[field] = value
  }

  await product.save()
  return serializeProduct(product)
}

export async function deleteProduct(
  productId: string,
  producer: ProductRequestUser,
): Promise<{ deleted: true; id: string }> {
  if (producer.role !== 'producer') {
    throw ApiError.forbidden('Only producer accounts can delete products')
  }

  const product = await findOwnedProduct(productId, producer)
  await product.deleteOne()

  return {
    deleted: true,
    id: String(product._id),
  }
}
