import assert from 'node:assert/strict'
import test from 'node:test'
import type { Request, RequestHandler, Response } from 'express'
import { Types } from 'mongoose'
import { Producer } from '../../models/Producer.js'
import { User } from '../../models/User.js'
import { completeProfileSchema } from '../auth/auth.schema.js'
import { completeProfile } from '../auth/auth.service.js'
import { producersRouter } from './producers.routes.js'
import { producerCatalogProfileSchema } from './producers.schema.js'

const ownerId = new Types.ObjectId()
const fields = {
  name: { en: 'New Name', ar: 'New Name' },
  description: { en: 'Description', ar: 'Description' },
  city: 'Riyadh',
}

test('catalog profile edits preserve the existing decision and cannot set approval fields', async (t) => {
  const layers = producersRouter.stack as unknown as Array<{
    route?: { path: string; methods: { put?: boolean }; stack: Array<{ handle: RequestHandler }> }
  }>
  const route = layers.find(({ route }) => route?.path === '/me/profile' && route.methods.put)?.route
  assert.ok(route)
  const [, , validate, edit] = route.stack.map(({ handle }) => handle)
  const result = { json: t.mock.fn() }
  const res = result as unknown as Response
  for (const status of ['approved', 'rejected'] as const) {
    const update = t.mock.method(Producer, 'findOneAndUpdate', async (filter: unknown, change: unknown) => {
      assert.deepEqual(filter, { ownerId: ownerId.toHexString() })
      assert.deepEqual(change, {
        $set: fields,
        $setOnInsert: { ownerId: ownerId.toHexString(), status: 'pending' },
      })
      return { ...fields, _id: ownerId, rating: 0, status }
    })
    const req = {
      user: { id: ownerId.toHexString() },
      body: { ...fields, status: 'approved', verificationApplication: { status: 'approved' } },
    } as unknown as Request
    await validate(req, res, assert.ifError)
    assert.deepEqual(req.body, producerCatalogProfileSchema.parse(fields))
    await edit(req, res, assert.ifError)
    assert.equal(update.mock.callCount(), 1)
    assert.deepEqual(result.json.mock.calls.at(-1)?.arguments, [{
      data: {
        ...fields,
        id: ownerId.toHexString(),
        rating: 0,
        status,
        verified: status === 'approved',
      },
    }])
    update.mock.restore()
  }
})

test('onboarding only sets pending on insert and cannot replace the saved application', async (t) => {
  const user = { _id: ownerId, role: 'producer', status: 'active', save: async () => {} }
  t.mock.method(User, 'findOne', async () => user)
  const update = t.mock.method(Producer, 'findOneAndUpdate', async (filter: unknown, change: unknown) => {
    assert.deepEqual(filter, { ownerId })
    assert.deepEqual(change, {
      $set: { name: { en: 'New Name', ar: 'New Name' }, city: 'Riyadh' },
      $setOnInsert: { ownerId, status: 'pending' },
    })
  })
  const document = { fileName: 'sample.pdf', mimeType: 'application/pdf', dataUrl: 'data:application/pdf;base64,AA==' }
  const input = completeProfileSchema.parse({
    role: 'producer',
    profile: {
      businessName: 'New Name', phone: '555', city: 'Riyadh', district: 'District',
      street: 'Street', buildingNumber: '1', postalCode: '12345',
      authorizationType: 'freelance', authorizationNumber: 'AUTH-1', authorizationExpiry: '2027-01-01',
      authorizationDocument: document,
      healthCertificateNumber: 'HC-1', healthCertificateExpiry: '2027-01-01', healthCertificateDocument: document,
      approvalStatus: 'approved',
    },
  })
  assert.equal('approvalStatus' in input.profile, false)
  await completeProfile('user_example', input)
  assert.equal(update.mock.callCount(), 1)
  assert.equal(user.status, 'active')
})
