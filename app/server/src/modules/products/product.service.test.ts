import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { ApiError } from '../../lib/ApiError.js'
import { Producer } from '../../models/Producer.js'
import { Product } from '../../models/Product.js'
import {
  createProduct,
  deleteProduct,
  getProductById,
  updateProduct,
  type ProductRequestUser,
} from './product.service.js'

const approvedProducer: ProductRequestUser = {
  id: '507f1f77bcf86cd799439011',
  role: 'producer',
  status: 'active',
  profileCompleted: true,
  profile: null,
}

function mockProducerStatus(t: TestContext, status: 'approved' | 'pending' | 'rejected' | null) {
  return t.mock.method(Producer, 'exists', async (filter: unknown) => {
    assert.deepEqual(filter, { ownerId: approvedProducer.id, status: 'approved' })
    return status === 'approved' ? { _id: '507f1f77bcf86cd799439020' } : null
  })
}

const validInput = {
  name: { en: 'Chocolate cookies', ar: 'كوكيز الشوكولاتة' },
  description: { en: 'Box of 12', ar: 'علبة من ١٢' },
  category: 'sweets' as const,
  price: 20,
  quantity: 48,
  availability: 'available' as const,
}

function fakeProduct(overrides: Record<string, unknown> = {}) {
  const data = {
    _id: '507f1f77bcf86cd799439012',
    producerId: approvedProducer.id,
    ...validInput,
    availability: 'available',
    createdAt: new Date('2026-11-30T00:00:00.000Z'),
    updatedAt: new Date('2026-11-30T00:00:00.000Z'),
    ...overrides,
  }

  return {
    ...data,
    save: async function () {
      Object.assign(data, this)
    },
    deleteOne: async function () {
      return { deletedCount: 1 }
    },
    toJSON() {
      return {
        id: String(data._id),
        name: data.name,
        description: data.description,
        category: data.category,
        price: data.price,
        quantity: data.quantity,
        availability: data.availability,
        createdAt: data.createdAt.toISOString(),
        updatedAt: data.updatedAt.toISOString(),
      }
    },
  }
}

test('creates a product for the approved authenticated producer', async (t) => {
  mockProducerStatus(t, 'approved')
  const productModel = Product as unknown as {
    create: (value: unknown) => Promise<unknown>
  }
  const originalCreate = productModel.create
  productModel.create = async (value: unknown) => {
    const input = value as Record<string, unknown>
    assert.equal(String(input.producerId), approvedProducer.id)
    return fakeProduct(input)
  }

  try {
    const result = await createProduct(validInput, approvedProducer) as {
      id: string
      quantity: number
    }
    assert.equal(result.id, '507f1f77bcf86cd799439012')
    assert.equal(result.quantity, 48)
  } finally {
    productModel.create = originalCreate
  }
})

for (const status of ['pending', 'rejected', null] as const) {
  test(`blocks product creation and public detail for producer status ${status ?? 'missing'}`, async (t) => {
    mockProducerStatus(t, status)
    t.mock.method(Product, 'findById', async () => fakeProduct())
    const write = t.mock.method(Product, 'create', () => assert.fail('Unapproved products cannot be created'))
    const user = { ...approvedProducer, profile: { approvalStatus: 'approved' } }

    for (const availability of ['available', 'unavailable'] as const) {
      await assert.rejects(createProduct({ ...validInput, availability }, user), {
        statusCode: 403, code: 'PRODUCER_NOT_APPROVED',
      })
    }
    assert.equal(write.mock.callCount(), 0)
    await assert.rejects(getProductById('507f1f77bcf86cd799439012'), {
      statusCode: 404, code: 'PRODUCT_NOT_FOUND',
    })
    assert.ok(await getProductById('507f1f77bcf86cd799439012', user))
  })
}

test('retrieves an available product for unauthenticated and cafe users', async (t) => {
  mockProducerStatus(t, 'approved')
  const productModel = Product as unknown as {
    findById: (value: unknown) => Promise<unknown>
  }
  const originalFindById = productModel.findById
  productModel.findById = async () => fakeProduct()

  try {
    const anonymous = await getProductById(
      '507f1f77bcf86cd799439012',
    )
    assert.equal((anonymous as { id: string }).id, '507f1f77bcf86cd799439012')

    const cafe = await getProductById(
      '507f1f77bcf86cd799439012',
      {
        id: '507f1f77bcf86cd799439099',
        role: 'cafe',
        status: 'active',
        profileCompleted: true,
        profile: {},
      },
    )
    assert.equal((cafe as { id: string }).id, '507f1f77bcf86cd799439012')
  } finally {
    productModel.findById = originalFindById
  }
})

test('does not expose unavailable products through public or cafe access', async () => {
  const productModel = Product as unknown as {
    findById: (value: unknown) => Promise<unknown>
  }
  const originalFindById = productModel.findById
  productModel.findById = async () => fakeProduct({ availability: 'unavailable' })

  try {
    await assert.rejects(
      getProductById('507f1f77bcf86cd799439012'),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'PRODUCT_NOT_FOUND',
    )
  } finally {
    productModel.findById = originalFindById
  }
})

test('allows producers to retrieve only their own products', async () => {
  const productModel = Product as unknown as {
    findById: (value: unknown) => Promise<unknown>
  }
  const originalFindById = productModel.findById
  productModel.findById = async () => fakeProduct()

  try {
    const own = await getProductById(
      '507f1f77bcf86cd799439012',
      approvedProducer,
    )
    assert.equal((own as { id: string }).id, '507f1f77bcf86cd799439012')

    await assert.rejects(
      getProductById('507f1f77bcf86cd799439012', {
        ...approvedProducer,
        id: '507f1f77bcf86cd799439099',
      }),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'PRODUCT_NOT_FOUND',
    )
  } finally {
    productModel.findById = originalFindById
  }
})

test('allows administrators to retrieve products and reports missing products', async () => {
  const productModel = Product as unknown as {
    findById: (value: unknown) => Promise<unknown>
  }
  const originalFindById = productModel.findById
  productModel.findById = async (value: unknown) =>
    String(value) === '507f1f77bcf86cd799439012'
      ? fakeProduct({ availability: 'unavailable' })
      : null

  try {
    const admin = await getProductById(
      '507f1f77bcf86cd799439012',
      {
        id: '507f1f77bcf86cd799439100',
        role: 'admin',
        status: 'active',
        profileCompleted: true,
        profile: null,
      },
    )
    assert.equal((admin as { id: string }).id, '507f1f77bcf86cd799439012')

    await assert.rejects(
      getProductById('507f1f77bcf86cd799439013'),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'PRODUCT_NOT_FOUND',
    )
  } finally {
    productModel.findById = originalFindById
  }
})

test('rejects invalid product identifiers before database lookup', async () => {
  await assert.rejects(
    getProductById('p-1001'),
    (error: unknown) =>
      error instanceof ApiError &&
      error.statusCode === 400 &&
      error.code === 'INVALID_PRODUCT_ID',
  )
})

test('updates only supplied fields and preserves existing fields', async (t) => {
  mockProducerStatus(t, 'approved')
  const productModel = Product as unknown as {
    findById: (value: unknown) => Promise<unknown>
  }
  const originalFindById = productModel.findById
  productModel.findById = async () => fakeProduct()

  try {
    const result = await updateProduct(
      '507f1f77bcf86cd799439012',
      { price: 25, quantity: 7 },
      approvedProducer,
    ) as { price: number; quantity: number; category: string }

    assert.equal(result.price, 25)
    assert.equal(result.quantity, 7)
    assert.equal(result.category, 'sweets')
  } finally {
    productModel.findById = originalFindById
  }
})

test('blocks updates by foreign producers and nonexistent products', async () => {
  const productModel = Product as unknown as {
    findById: (value: unknown) => Promise<unknown>
  }
  const originalFindById = productModel.findById
  productModel.findById = async (value: unknown) =>
    String(value) === '507f1f77bcf86cd799439012'
      ? fakeProduct()
      : null

  try {
    await assert.rejects(
      updateProduct(
        '507f1f77bcf86cd799439012',
        { price: 25 },
        { ...approvedProducer, id: '507f1f77bcf86cd799439099' },
      ),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 403 &&
        error.code === 'PRODUCT_OWNER_MISMATCH',
    )

    await assert.rejects(
      updateProduct(
        '507f1f77bcf86cd799439013',
        { price: 25 },
        approvedProducer,
      ),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'PRODUCT_NOT_FOUND',
    )
  } finally {
    productModel.findById = originalFindById
  }
})

test('blocks unapproved publication while allowing edits to unavailable products', async (t) => {
  const lookup = mockProducerStatus(t, 'pending')
  const productModel = Product as unknown as {
    findById: (value: unknown) => Promise<unknown>
  }
  const originalFindById = productModel.findById
  productModel.findById = async () => fakeProduct({ availability: 'unavailable' })

  const unapproved = {
    ...approvedProducer,
    profile: { approvalStatus: 'approved' },
  }

  try {
    assert.deepEqual(
      (await updateProduct('507f1f77bcf86cd799439012', { price: 27 }, unapproved) as { price: number }).price,
      27,
    )
    assert.equal(lookup.mock.callCount(), 0)
    await assert.rejects(
      updateProduct(
        '507f1f77bcf86cd799439012',
        { availability: 'available' },
        unapproved,
      ),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 403 &&
        error.code === 'PRODUCER_NOT_APPROVED',
    )
  } finally {
    productModel.findById = originalFindById
  }
})

test('deletes an owned product and rejects foreign or nonexistent products', async () => {
  const productModel = Product as unknown as {
    findById: (value: unknown) => Promise<unknown>
  }
  const originalFindById = productModel.findById
  productModel.findById = async (value: unknown) =>
    String(value) === '507f1f77bcf86cd799439012'
      ? fakeProduct()
      : null

  try {
    const result = await deleteProduct(
      '507f1f77bcf86cd799439012',
      approvedProducer,
    )
    assert.deepEqual(result, {
      deleted: true,
      id: '507f1f77bcf86cd799439012',
    })

    await assert.rejects(
      deleteProduct(
        '507f1f77bcf86cd799439012',
        { ...approvedProducer, id: '507f1f77bcf86cd799439099' },
      ),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 403 &&
        error.code === 'PRODUCT_OWNER_MISMATCH',
    )

    await assert.rejects(
      deleteProduct('507f1f77bcf86cd799439013', approvedProducer),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === 'PRODUCT_NOT_FOUND',
    )
  } finally {
    productModel.findById = originalFindById
  }
})

test('rejects update and deletion by incorrect roles', async () => {
  const cafe = {
    id: '507f1f77bcf86cd799439099',
    role: 'cafe' as const,
    status: 'active' as const,
    profileCompleted: true,
    profile: {},
  }

  await assert.rejects(
    updateProduct('507f1f77bcf86cd799439012', { price: 25 }, cafe),
    (error: unknown) =>
      error instanceof ApiError &&
      error.statusCode === 403,
  )
  await assert.rejects(
    deleteProduct('507f1f77bcf86cd799439012', cafe),
    (error: unknown) =>
      error instanceof ApiError &&
      error.statusCode === 403,
  )
})
