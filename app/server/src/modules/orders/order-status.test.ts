import assert from 'node:assert/strict'
import test from 'node:test'
import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Order, orderStatuses } from '../../models/Order.js'
import { orderStatusTransitions, assertOrderStatusTransition } from './order-status.js'

test('defaults new orders to placed and computes totals from item price snapshots', async () => {
  const order = new Order({
    cafeId: new Types.ObjectId(),
    producerId: new Types.ObjectId(),
    items: [
      {
        productId: new Types.ObjectId(),
        productName: { en: 'Sourdough loaf', ar: 'خبز الساوردو' },
        quantity: 2,
        unitPrice: 26,
      },
    ],
    address: 'Olaya, Riyadh',
    payment: 'cash',
    deliveryAt: new Date('2026-12-01T10:00:00.000Z'),
    note: { en: 'Deliver in the morning.', ar: 'يرجى التوصيل صباحاً.' },
  })

  await order.validate()

  assert.equal(order.status, 'placed')
  assert.equal(order.totalAmount, 52)
  assert.equal(order.items[0].unitPrice, 26)
})

test('accepts a checkout order without a delivery time or note', async () => {
  const order = new Order({
    cafeId: new Types.ObjectId(),
    producerId: new Types.ObjectId(),
    items: [
      {
        productId: new Types.ObjectId(),
        productName: { en: 'Sourdough loaf', ar: 'خبز الساوردو' },
        quantity: 1,
        unitPrice: 26,
      },
    ],
    address: 'Olaya, Riyadh',
    payment: 'mada',
  })

  await order.validate()

  assert.equal(order.deliveryAt, undefined)
  assert.equal(order.totalAmount, 26)
})

test('allows each forward order lifecycle transition', () => {
  for (const current of orderStatuses) {
    for (const next of orderStatusTransitions[current]) {
      assert.doesNotThrow(() => assertOrderStatusTransition(current, next))
    }
  }
})

test('allows cancellation only while an order is placed', () => {
  assert.doesNotThrow(() => assertOrderStatusTransition('placed', 'cancelled'))

  for (const current of ['accepted', 'rejected', 'preparing', 'ready', 'completed', 'cancelled'] as const) {
    assert.throws(
      () => assertOrderStatusTransition(current, 'cancelled'),
      (error: unknown) => error instanceof ApiError && error.statusCode === 409,
    )
  }
})

test('rejects skipping or reopening order states with a conflict error', () => {
  assert.throws(
    () => assertOrderStatusTransition('placed', 'preparing'),
    (error: unknown) => error instanceof ApiError && error.statusCode === 409,
  )
  assert.throws(
    () => assertOrderStatusTransition('completed', 'accepted'),
    (error: unknown) => error instanceof ApiError && error.statusCode === 409,
  )
})
