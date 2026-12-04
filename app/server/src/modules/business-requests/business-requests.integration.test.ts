import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import test from 'node:test'
import mongoose, { Types } from 'mongoose'
import { BusinessOffer } from '../../models/BusinessOffer.js'
import { BusinessRequest } from '../../models/BusinessRequest.js'

type TestAccount = { id: string; role: 'cafe' | 'producer' }
type RequestData = { id: string; business: { en: string; ar: string }; hasSubmittedOffer: boolean }
type OfferData = { id: string; details: string; unitPrice: number }

test('cafés publish requests, suppliers send one offer, and only the owner reads offers', {
  skip: process.env.NAMEER_BUSINESS_REQUEST_INTEGRATION_TESTS !== '1',
}, async () => {
  const databaseName = `nameer_business_requests_test_${process.pid}_${Date.now()}`
  const uri = `mongodb://127.0.0.1:27017/${databaseName}`
  process.env.NODE_ENV = 'test'
  process.env.DOTENV_CONFIG_PATH = `${databaseName}.unused-env`
  process.env.MONGODB_URI = uri
  process.env.CLERK_PUBLISHABLE_KEY = `pk_test_${Buffer.from('clerk.example.test$').toString('base64')}`
  process.env.CLERK_SECRET_KEY = 'sk_test_local_test_only'

  let server: Server | undefined
  let connected = false
  try {
    const { app } = await import('../../app.js')
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
    connected = true
    await Promise.all([BusinessRequest.init(), BusinessOffer.createIndexes()])

    const listener = app.listen(0, '127.0.0.1')
    server = listener
    await new Promise<void>((resolve, reject) => {
      listener.once('listening', resolve)
      listener.once('error', reject)
    })
    const port = (listener.address() as AddressInfo).port
    const path = `http://127.0.0.1:${port}/api/v1/business-requests`
    const cafe = { id: new Types.ObjectId().toString(), role: 'cafe' } as const
    const otherCafe = { id: new Types.ObjectId().toString(), role: 'cafe' } as const
    const producer = { id: new Types.ObjectId().toString(), role: 'producer' } as const
    const otherProducer = { id: new Types.ObjectId().toString(), role: 'producer' } as const

    async function call<T>(suffix = '', account?: TestAccount, body?: object) {
      const headers = new Headers()
      if (account) {
        headers.set('x-mock-user-id', account.id)
        headers.set('x-mock-role', account.role)
        headers.set('x-mock-name', `Test ${account.role}`)
      }
      if (body) headers.set('Content-Type', 'application/json')
      const response = await fetch(path + suffix, {
        method: body ? 'POST' : 'GET',
        headers,
        body: body ? JSON.stringify(body) : undefined,
      })
      assert.equal(response.headers.get('cache-control'), 'no-store')
      const data = (await response.json() as { data: T }).data
      return { status: response.status, data }
    }

    const request = {
      title: 'Weekly pastries',
      description: 'Pastries for our breakfast menu',
      product: 'Croissants',
      quantity: 50,
      delivery: 'Every Monday',
      location: 'Riyadh',
      unitPrice: 12.35,
    }

    assert.equal((await call()).status, 401)
    assert.equal((await call('', producer, request)).status, 403)
    assert.equal((await call('', cafe, { ...request, cafeId: otherCafe.id })).status, 400)
    const posted = await call<RequestData>('', cafe, request)
    assert.equal(posted.status, 201)
    assert.deepEqual(posted.data.business, { en: 'Test cafe', ar: 'Test cafe' })
    assert.equal('cafeId' in posted.data, false)
    const detailPath = `/${posted.data.id}`
    const offersPath = `${detailPath}/offers`
    assert.deepEqual((await call<RequestData[]>('', otherCafe)).data, [])
    assert.equal((await call(detailPath, otherCafe)).status, 404)
    assert.equal((await call('/invalid-id', producer)).status, 400)
    assert.equal((await call<RequestData[]>('?page=1&limit=1', producer)).data[0]?.id, posted.data.id)
    assert.equal((await call<RequestData>(detailPath, producer)).data.hasSubmittedOffer, false)

    const offer = { details: 'Available weekly', unitPrice: 11.25, deliveryDays: 3, deliveryTime: '09:30', providesDelivery: true }
    assert.equal((await call(offersPath, cafe, offer)).status, 403)
    assert.equal((await call(offersPath, producer, { ...offer, deliveryTime: '25:30' })).status, 400)
    assert.equal((await call(offersPath, producer, { ...offer, producerId: otherProducer.id })).status, 400)
    const concurrent = await Promise.all([
      call<OfferData>(offersPath, producer, offer),
      call<OfferData>(offersPath, producer, offer),
    ])
    assert.deepEqual(concurrent.map(({ status }) => status).sort(), [200, 201])
    assert.equal(concurrent[0].data.id, concurrent[1].data.id)
    assert.equal(await BusinessOffer.countDocuments(), 1)

    assert.equal((await call<RequestData[]>('', producer)).data[0]?.hasSubmittedOffer, true)
    assert.equal((await call<RequestData>(detailPath, otherProducer)).data.hasSubmittedOffer, false)
    assert.equal((await call(offersPath, producer)).status, 403)
    assert.equal((await call(offersPath, otherCafe)).status, 404)
    const received = await call<OfferData[]>(offersPath, cafe)
    assert.equal(received.status, 200)
    assert.equal(received.data.length, 1)
    assert.equal(received.data[0]?.unitPrice, 11.25)
    assert.equal(received.data[0]?.details, offer.details)
    assert.equal('producerId' in received.data[0], false)
  } finally {
    try {
      if (server) {
        const listener = server
        await new Promise<void>((resolve, reject) => {
          listener.close((error) => error ? reject(error) : resolve())
        })
      }
      if (connected) await mongoose.connection.dropDatabase()
    } finally {
      await mongoose.disconnect()
    }
  }
})
