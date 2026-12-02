import assert from 'node:assert/strict'
import test from 'node:test'
import { Types } from 'mongoose'
import { Notification } from '../../models/Notification.js'
import { listNotificationsQuerySchema } from './notifications.schema.js'
import { listNotifications } from './notifications.service.js'

test('validates notification pagination and rejects other query fields', () => {
  assert.deepEqual(listNotificationsQuerySchema.parse({}), { page: 1, limit: 12 })
  assert.deepEqual(listNotificationsQuerySchema.parse({ page: '2', limit: '5' }), { page: 2, limit: 5 })
  for (const input of [{ page: '0' }, { limit: '51' }, { recipientId: 'another-user' }]) {
    assert.equal(listNotificationsQuerySchema.safeParse(input).success, false)
  }
})

test('scopes the count and page to the recipient and returns only public fields', async (t) => {
  const recipientId = new Types.ObjectId()
  const orderId = new Types.ObjectId()
  const _id = new Types.ObjectId()
  const createdAt = new Date('2026-12-02T10:00:00Z')
  const find = Notification.find.bind(Notification)

  t.mock.method(Notification, 'countDocuments', async (filter: unknown) => {
    assert.deepEqual(filter, { recipientId })
    return 6
  })
  t.mock.method(Notification, 'find', (filter: { recipientId: Types.ObjectId }) => {
    assert.deepEqual(filter, { recipientId })
    const query = find(filter)
    t.mock.method(query, 'exec', async () => {
      assert.deepEqual(query.getOptions(), { sort: { createdAt: -1, _id: -1 }, skip: 5, limit: 5 })
      return [{ _id, recipientId, orderId, createdAt, type: 'order_placed', eventId: 'internal', __v: 0 }]
    })
    return query
  })

  assert.deepEqual(await listNotifications(String(recipientId), { page: 2, limit: 5 }), {
    data: [{
      id: String(_id),
      type: 'order_placed',
      orderId: String(orderId),
      verificationApplicationId: null,
      createdAt: createdAt.toISOString(),
      readAt: null,
    }],
    meta: { page: 2, limit: 5, total: 6, totalPages: 2 },
  })
})

test('returns a valid empty page for a recipient with no notifications', async (t) => {
  const recipientId = new Types.ObjectId()
  t.mock.method(Notification, 'countDocuments', async (filter: unknown) => {
    assert.deepEqual(filter, { recipientId })
    return 0
  })
  const find = t.mock.method(Notification, 'find', () => {
    assert.fail('An empty result does not need a MongoDB page query')
  })

  assert.deepEqual(await listNotifications(String(recipientId), { page: 1, limit: 12 }), {
    data: [],
    meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
  })
  assert.equal(find.mock.callCount(), 0)
})
