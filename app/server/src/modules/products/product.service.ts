import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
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

/**
 * Reads approval from the existing role-specific producer profile only.
 * No separate approval model or state is created by this module.
 */
export function isProducerApproved(user: ProductRequestUser): boolean {
  if (user.role !== 'producer' || user.status !== 'active') return false
  if (typeof user.profile !== 'object' || user.profile === null) return false

  const profile = user.profile as { approvalStatus?: unknown }
  return profile.approvalStatus === 'approved'
}

function serializeProduct(product: {
  toJSON: () => object
}): object {
  return product.toJSON()
}

async function findOwnedProduct(
  productId: string,
  producer: ProductRequestUser,
) {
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
  if (!isProducerApproved(producer)) {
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

  if (viewer?.role === 'producer') {
    if (String(product.producerId) !== viewer.id) {
      throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND')
    }
  } else if (viewer?.role === 'admin') {
    // Administrators may retrieve products for moderation.
  } else if (product.availability !== 'available') {
    throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND')
  }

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
    !isProducerApproved(producer)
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
