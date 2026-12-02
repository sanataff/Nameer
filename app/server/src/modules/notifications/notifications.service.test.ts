import assert from 'node:assert/strict'
import test from 'node:test'
import { Types } from 'mongoose'
import { Notification } from '../../models/Notification.js'
import { listNotificationsQuerySchema, notificationIdParamSchema } from './notifications.schema.js'
import { createNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from './notifications.service.js'

test('treats duplicate delivery as success and propagates unrelated insert failures', async (t) => {
  const recipientId = new Types.ObjectId()
  const orderId = new Types.ObjectId()
  const event = { recipientId, orderId, type: 'order_placed', eventId: `order:${orderId}:placed` } as const
  const create = t.mock.method(Notification, 'create', async (_input: unknown) => {})

  await createNotification(event)
  create.mock.mockImplementation(async () => {
    throw Object.assign(new Error('duplicate event'), {
      code: 11000,
      keyPattern: { recipientId: 1, eventId: 1 },
    })
  })
  await createNotification(event)
  assert.deepEqual(create.mock.calls.map((call) => call.arguments[0]), [event, event])

  const otherFailure = Object.assign(new Error('unexpected duplicate'), {
    code: 11000,
    keyPattern: { _id: 1 },
  })
  create.mock.mockImplementation(async () => { throw otherFailure })
  await assert.rejects(createNotification(event), otherFailure)
})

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

test('validates notification IDs as MongoDB ObjectIds', () => {
  const notificationId = String(new Types.ObjectId())
  assert.deepEqual(notificationIdParamSchema.parse({ notificationId }), { notificationId })
  assert.equal(notificationIdParamSchema.safeParse({ notificationId: 'bad-id' }).success, false)
})

type NotificationMatch = { _id: Types.ObjectId; recipientId: Types.ObjectId }
type ReadUpdate = { $set: { readAt: Date } }

test('bulk read updates only the recipient’s unread notifications and is safe to repeat', async (t) => {
  const recipientId = new Types.ObjectId()
  const otherRecipientId = new Types.ObjectId()
  const originalReadAt = new Date('2026-12-02T10:00:00Z')
  const records: Array<{ recipientId: Types.ObjectId; readAt: Date | null }> = [
    { recipientId, readAt: null },
    { recipientId, readAt: null },
    { recipientId, readAt: originalReadAt },
    { recipientId: otherRecipientId, readAt: null },
  ]
  const update = t.mock.method(Notification, 'updateMany', async (
    filter: { recipientId: Types.ObjectId; readAt: null },
    changes: ReadUpdate,
  ) => {
    assert.deepEqual(filter, { recipientId, readAt: null })
    assert.ok(changes.$set.readAt instanceof Date)
    const matches = records.filter((record) => (
      record.recipientId.equals(filter.recipientId) && record.readAt === filter.readAt
    ))
    for (const record of matches) record.readAt = changes.$set.readAt
    return { modifiedCount: matches.length }
  })

  assert.deepEqual(await markAllNotificationsRead(String(recipientId)), { updatedCount: 2 })
  const firstReadAt = records[0].readAt
  assert.ok(firstReadAt instanceof Date)
  assert.equal(records[1].readAt, firstReadAt)
  assert.equal(records[2].readAt, originalReadAt)
  assert.equal(records[3].readAt, null)

  assert.deepEqual(await markAllNotificationsRead(String(recipientId)), { updatedCount: 0 })
  assert.equal(records[0].readAt, firstReadAt)
  assert.equal(records[1].readAt, firstReadAt)
  assert.equal(records[2].readAt, originalReadAt)
  assert.equal(records[3].readAt, null)
  assert.equal(update.mock.callCount(), 2)
})

test('bulk read succeeds with zero updates for an empty inbox', async (t) => {
  const recipientId = new Types.ObjectId()
  t.mock.method(Notification, 'updateMany', async (filter: unknown) => {
    assert.deepEqual(filter, { recipientId, readAt: null })
    return { modifiedCount: 0 }
  })

  assert.deepEqual(await markAllNotificationsRead(String(recipientId)), { updatedCount: 0 })
})

test('marks only an owned, unread notification and preserves the first read time', async (t) => {
  const recipientId = new Types.ObjectId()
  const notificationId = new Types.ObjectId()
  const orderId = new Types.ObjectId()
  const createdAt = new Date('2026-12-02T10:00:00Z')
  const stored = {
    _id: notificationId,
    recipientId,
    orderId,
    type: 'order_placed',
    eventId: 'internal',
    createdAt,
    readAt: null as Date | null,
  }
  const match = { _id: notificationId, recipientId }
  const find = Notification.findOne.bind(Notification)

  t.mock.method(Notification, 'findOneAndUpdate', (filter: NotificationMatch, changes: ReadUpdate, options: unknown) => {
    assert.deepEqual(filter, { ...match, readAt: null })
    assert.deepEqual(options, { returnDocument: 'after' })
    assert.ok(changes.$set.readAt instanceof Date)
    const query = find(filter)
    t.mock.method(query, 'exec', async () => {
      if (stored.readAt) return null
      stored.readAt = changes.$set.readAt
      return stored
    })
    return query
  })
  const fallback = t.mock.method(Notification, 'findOne', (filter: NotificationMatch) => {
    assert.deepEqual(filter, match)
    const query = find(filter)
    t.mock.method(query, 'exec', async () => stored)
    return query
  })

  const first = await markNotificationRead(String(recipientId), String(notificationId))
  assert.ok(stored.readAt instanceof Date)
  assert.deepEqual(first, {
    id: String(notificationId),
    type: 'order_placed',
    orderId: String(orderId),
    verificationApplicationId: null,
    createdAt: createdAt.toISOString(),
    readAt: stored.readAt.toISOString(),
  })
  assert.equal(fallback.mock.callCount(), 0)
  assert.deepEqual(await markNotificationRead(String(recipientId), String(notificationId)), first)
  assert.equal(fallback.mock.callCount(), 1)
})

test('returns the same 404 for missing and foreign notifications', async (t) => {
  const recipientId = new Types.ObjectId()
  const foreignId = new Types.ObjectId()
  const missingId = new Types.ObjectId()
  const find = Notification.findOne.bind(Notification)
  const foreignNotification = { _id: foreignId, recipientId: new Types.ObjectId() }

  t.mock.method(Notification, 'findOneAndUpdate', (filter: NotificationMatch) => {
    assert.deepEqual(filter.recipientId, recipientId)
    const query = find(filter)
    t.mock.method(query, 'exec', async () => null)
    return query
  })
  t.mock.method(Notification, 'findOne', (filter: NotificationMatch) => {
    assert.deepEqual(filter.recipientId, recipientId)
    const query = find(filter)
    t.mock.method(query, 'exec', async () => (
      foreignNotification._id.equals(filter._id) && foreignNotification.recipientId.equals(filter.recipientId)
        ? foreignNotification
        : null
    ))
    return query
  })

  for (const id of [missingId, foreignId]) {
    await assert.rejects(markNotificationRead(String(recipientId), String(id)), {
      statusCode: 404,
      code: 'NOTIFICATION_NOT_FOUND',
    })
  }
})
