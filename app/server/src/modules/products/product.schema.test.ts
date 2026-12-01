import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createProductSchema,
  productIdParamSchema,
  updateProductSchema,
} from './product.schema.js'

const validProduct = {
  name: { en: 'Chocolate cookies', ar: 'كوكيز الشوكولاتة' },
  description: { en: 'Box of 12', ar: 'علبة من ١٢' },
  category: 'sweets',
  price: 20,
  quantity: 48,
  availability: 'available',
}

test('accepts valid product creation data', () => {
  assert.deepEqual(createProductSchema.parse(validProduct), validProduct)
})

test('rejects missing and invalid product fields', () => {
  assert.throws(() => createProductSchema.parse({
    ...validProduct,
    name: { en: '', ar: 'اسم' },
  }))

  assert.throws(() => createProductSchema.parse({
    ...validProduct,
    category: 'other',
  }))

  assert.throws(() => createProductSchema.parse({
    ...validProduct,
    price: 0,
  }))

  assert.throws(() => createProductSchema.parse({
    ...validProduct,
    quantity: 1.5,
  }))

  assert.throws(() => createProductSchema.parse({
    ...validProduct,
    quantity: -1,
  }))
})

test('validates availability as available or unavailable', () => {
  assert.doesNotThrow(() => createProductSchema.parse({
    ...validProduct,
    availability: 'unavailable',
  }))
  assert.throws(() => createProductSchema.parse({
    ...validProduct,
    availability: 'paused',
  }))
})

test('rejects protected ownership and system-managed fields', () => {
  for (const field of [
    'producerId',
    'id',
    '_id',
    'createdAt',
    'updatedAt',
    '__v',
  ]) {
    assert.throws(() => createProductSchema.parse({
      ...validProduct,
      [field]: 'not-client-controlled',
    }))
  }
})

test('partial updates preserve omitted fields and do not overwrite them', () => {
  assert.deepEqual(
    updateProductSchema.parse({ quantity: 3, availability: 'unavailable' }),
    { quantity: 3, availability: 'unavailable' },
  )
  assert.throws(() => updateProductSchema.parse({}))
})

test('rejects protected fields and invalid values in partial updates', () => {
  assert.throws(() => updateProductSchema.parse({
    price: -1,
  }))
  assert.throws(() => updateProductSchema.parse({
    producerId: '507f1f77bcf86cd799439011',
  }))
  assert.throws(() => updateProductSchema.parse({
    updatedAt: '2026-11-30T00:00:00.000Z',
  }))
})

test('validates product route identifiers as MongoDB ObjectIds', () => {
  assert.deepEqual(
    productIdParamSchema.parse({ productId: '507f1f77bcf86cd799439011' }),
    { productId: '507f1f77bcf86cd799439011' },
  )
  assert.throws(() => productIdParamSchema.parse({ productId: 'p-1001' }))
})
