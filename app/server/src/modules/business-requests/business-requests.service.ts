import { mongo, Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { BusinessOffer } from '../../models/BusinessOffer.js'
import { BusinessRequest } from '../../models/BusinessRequest.js'
import type {
  BusinessRequestsQuery,
  CreateBusinessOfferInput,
  CreateBusinessRequestInput,
} from './business-requests.schema.js'

type Actor = NonNullable<Express.Request['user']>
type RequestRecord = Pick<
  InstanceType<typeof BusinessRequest>,
  '_id' | 'business' | 'title' | 'description' | 'product' | 'quantity' | 'delivery' | 'location' | 'unitPrice' | 'createdAt'
>
type OfferRecord = Pick<
  InstanceType<typeof BusinessOffer>,
  '_id' | 'producerName' | 'details' | 'unitPrice' | 'deliveryDays' | 'deliveryTime' | 'providesDelivery' | 'createdAt'
>

const newestFirst = { createdAt: -1, _id: -1 } as const

function displayName(actor: Actor) {
  const profile = actor.profile
  if (typeof profile === 'object' && profile !== null && 'businessName' in profile) {
    const name = profile.businessName
    if (typeof name === 'string' && name.trim()) return name.trim().slice(0, 120)
  }
  return actor.name.trim().slice(0, 120)
}

function actorId(actor: Actor) {
  if (!Types.ObjectId.isValid(actor.id)) {
    throw ApiError.badRequest('The account ID must be a MongoDB ObjectId', 'INVALID_ACCOUNT_ID')
  }
  return new Types.ObjectId(actor.id)
}

function toRequest(record: RequestRecord, hasSubmittedOffer = false) {
  return {
    id: record._id.toString(),
    business: record.business,
    title: record.title,
    description: record.description,
    product: record.product,
    quantity: record.quantity,
    delivery: record.delivery,
    location: record.location,
    unitPrice: record.unitPrice,
    createdAt: record.createdAt,
    hasSubmittedOffer,
  }
}

function toOffer(record: OfferRecord) {
  return {
    id: record._id.toString(),
    producerName: record.producerName,
    details: record.details,
    unitPrice: record.unitPrice,
    deliveryDays: record.deliveryDays,
    deliveryTime: record.deliveryTime,
    providesDelivery: record.providesDelivery,
    createdAt: record.createdAt,
  }
}

function pageMeta({ page, limit }: BusinessRequestsQuery, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) }
}

function requestFilter(actor: Actor, userId: Types.ObjectId) {
  return actor.role === 'cafe' ? { cafeId: userId } : {}
}

async function findVisibleRequest(actor: Actor, userId: Types.ObjectId, requestId: string) {
  const record = await BusinessRequest.findOne({ _id: requestId, ...requestFilter(actor, userId) }).lean()
  if (!record) {
    throw ApiError.notFound('Business request not found', 'BUSINESS_REQUEST_NOT_FOUND')
  }
  return record
}

export async function createBusinessRequest(actor: Actor, input: CreateBusinessRequestInput) {
  const name = displayName(actor)
  const record = await BusinessRequest.create({
    ...input,
    cafeId: actorId(actor),
    business: { en: name, ar: name },
  })
  return toRequest(record)
}

export async function listBusinessRequests(actor: Actor, query: BusinessRequestsQuery) {
  const userId = actorId(actor)
  const filter = requestFilter(actor, userId)
  const [records, total] = await Promise.all([
    BusinessRequest.find(filter).sort(newestFirst)
      .skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    BusinessRequest.countDocuments(filter),
  ])

  const submitted = new Set<string>()
  if (actor.role === 'producer' && records.length > 0) {
    const offers = await BusinessOffer.find({
      producerId: userId,
      requestId: { $in: records.map((record) => record._id) },
    }).select('requestId').lean()
    for (const offer of offers) submitted.add(offer.requestId.toString())
  }

  return {
    data: records.map((record) => toRequest(record, submitted.has(record._id.toString()))),
    meta: pageMeta(query, total),
  }
}

export async function getBusinessRequest(actor: Actor, requestId: string) {
  const userId = actorId(actor)
  const record = await findVisibleRequest(actor, userId, requestId)
  const ownOffer = actor.role === 'producer'
    ? await BusinessOffer.exists({ requestId: record._id, producerId: userId })
    : null
  return toRequest(record, Boolean(ownOffer))
}

export async function submitBusinessOffer(actor: Actor, requestId: string, input: CreateBusinessOfferInput) {
  const producerId = actorId(actor)
  const record = await findVisibleRequest(actor, producerId, requestId)
  const filter = { requestId: record._id, producerId }

  try {
    const offer = await BusinessOffer.create({ ...input, ...filter, producerName: displayName(actor) })
    return { offer: toOffer(offer), created: true }
  } catch (error) {
    if (!(error instanceof mongo.MongoServerError) || error.code !== 11000) throw error
    // A repeat click or retry after a lost response returns the first saved offer.
    const existing = await BusinessOffer.findOne(filter).lean()
    if (!existing) throw error
    return { offer: toOffer(existing), created: false }
  }
}

export async function listBusinessOffers(actor: Actor, requestId: string, query: BusinessRequestsQuery) {
  const record = await findVisibleRequest(actor, actorId(actor), requestId)
  const filter = { requestId: record._id }
  const [offers, total] = await Promise.all([
    BusinessOffer.find(filter).sort(newestFirst)
      .skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    BusinessOffer.countDocuments(filter),
  ])
  return { data: offers.map(toOffer), meta: pageMeta(query, total) }
}
