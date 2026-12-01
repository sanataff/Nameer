import assert from 'node:assert/strict'
import test from 'node:test'
import { createOrderSchema, updateOrderStatusSchema } from './orders.schema.js'

const productId = '66b000000000000000000001'
const validInput = {
  items: [{ productId, quantity: 2 }],
  address: 'Olaya, Riyadh',
  payment: 'cash',
}

test('accepts the checkout payload and defaults optional delivery fields', () => {
  const parsed = createOrderSchema.parse(validInput)

  assert.equal(parsed.deliveryAt, undefined)
  assert.equal(parsed.note, undefined)
  assert.equal(parsed.payment, 'cash')
})

test('parses an optional delivery time and localized note', () => {
  const parsed = createOrderSchema.parse({
    ...validInput,
    deliveryAt: '2026-12-01T10:00:00.000Z',
    note: { en: 'Deliver in the morning.', ar: 'يرجى التوصيل صباحاً.' },
  })

  assert.equal(parsed.deliveryAt?.toISOString(), '2026-12-01T10:00:00.000Z')
  assert.equal(parsed.note?.en, 'Deliver in the morning.')
})

test('requires an address and a supported payment method', () => {
  assert.equal(createOrderSchema.safeParse({ ...validInput, address: '' }).success, false)
  assert.equal(createOrderSchema.safeParse({
    ...validInput,
    payment: 'visa',
  }).success, false)
  assert.equal(createOrderSchema.safeParse({
    items: validInput.items,
    payment: 'cash',
  }).success, false)
})

test('rejects duplicate products and client-controlled price or status fields', () => {
  assert.equal(createOrderSchema.safeParse({
    ...validInput,
    items: [
      { productId, quantity: 1 },
      { productId, quantity: 2 },
    ],
  }).success, false)

  assert.equal(createOrderSchema.safeParse({
    ...validInput,
    totalAmount: 1,
  }).success, false)

  assert.equal(createOrderSchema.safeParse({
    ...validInput,
    producerId: productId,
  }).success, false)

  assert.equal(createOrderSchema.safeParse({
    ...validInput,
    items: [{ productId, quantity: 2, unitPrice: 1 }],
  }).success, false)

  assert.equal(updateOrderStatusSchema.safeParse({ status: 'placed' }).success, true)
  assert.equal(updateOrderStatusSchema.safeParse({ status: 'unknown' }).success, false)
})
