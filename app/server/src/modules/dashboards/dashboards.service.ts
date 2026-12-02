import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Order, type OrderStatus } from '../../models/Order.js'
import { Producer } from '../../models/Producer.js'
import { Product } from '../../models/Product.js'

const timeZone = 'Asia/Riyadh'
const riyadhOffset = 3 * 60 * 60 * 1000
const recentCafeOrderLimit = 5
const activeOrderStatuses = ['placed', 'accepted', 'preparing', 'ready'] as const satisfies readonly OrderStatus[]
const pastOrderStatuses = ['completed', 'rejected', 'cancelled'] as const satisfies readonly OrderStatus[]

// Shift to Riyadh wall time for calendar arithmetic with UTC date methods.
function reportingDates(now: Date) {
  const localNow = new Date(now.getTime() + riyadhOffset)
  const year = localNow.getUTCFullYear()
  const month = localNow.getUTCMonth()
  const day = localNow.getUTCDate()
  const monthStart = Date.UTC(year, month, 1)
  const priorMonthStart = Date.UTC(year, month - 1, 1)
  const priorMonthDays = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const timeOfDay = localNow.getTime() - Date.UTC(year, month, day)
  const priorEnd = day > priorMonthDays ? monthStart : Date.UTC(year, month - 1, day) + timeOfDay
  const days = Array.from({ length: 7 }, (_, index) => Date.UTC(year, month, day - 6 + index))

  return {
    monthStart: new Date(monthStart - riyadhOffset),
    priorMonthStart: new Date(priorMonthStart - riyadhOffset),
    priorEnd: new Date(priorEnd - riyadhOffset),
    salesStart: new Date(days[0] - riyadhOffset),
    days: days.map((date) => new Date(date).toISOString().slice(0, 10)),
  }
}

interface OrderDashboardTotals {
  current: Array<{ amount: number; count: number }>
  previous: Array<{ amount: number }>
  daily: Array<{ _id: string; amount: number }>
}

export async function loadProducerDashboard(userId: string, now = new Date()) {
  if (!Types.ObjectId.isValid(userId)) {
    throw ApiError.badRequest('user_id is invalid', 'INVALID_USER_ID')
  }

  const producerId = new Types.ObjectId(userId)
  const dates = reportingDates(now)
  const current = { $gte: dates.monthStart, $lt: now }
  const previous = { $gte: dates.priorMonthStart, $lt: dates.priorEnd }
  const sales = { $gte: dates.salesStart, $lt: now }

  const [profile, products, [totals]] = await Promise.all([
    Producer.findOne({ ownerId: producerId }).select('name.en name.ar').lean(),
    Product.find({ producerId })
      .select('name.en name.ar category price quantity availability')
      .sort({ createdAt: -1, _id: -1 })
      .limit(3)
      .lean(),
    Order.aggregate<OrderDashboardTotals>([
      {
        $match: {
          producerId,
          status: 'completed',
          $or: [{ completedAt: current }, { completedAt: previous }, { completedAt: sales }],
        },
      },
      {
        $facet: {
          current: [
            { $match: { completedAt: current } },
            { $group: { _id: null, amount: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
          ],
          previous: [
            { $match: { completedAt: previous } },
            { $group: { _id: null, amount: { $sum: '$totalAmount' } } },
          ],
          daily: [
            { $match: { completedAt: sales } },
            {
              $group: {
                _id: { $dateToString: { date: '$completedAt', format: '%Y-%m-%d', timezone: timeZone } },
                amount: { $sum: '$totalAmount' },
              },
            },
          ],
        },
      },
    ]),
  ])

  const monthlyRevenue = totals?.current[0]?.amount ?? 0
  const previousRevenue = totals?.previous[0]?.amount ?? 0
  const amountsByDate = new Map(totals?.daily.map(({ _id, amount }) => [_id, amount]))

  return {
    businessName: profile ? { en: profile.name.en, ar: profile.name.ar } : null,
    currency: 'SAR',
    reportingPeriod: { timeZone, start: dates.monthStart.toISOString(), end: now.toISOString() },
    monthlyRevenue,
    completedOrdersThisMonth: totals?.current[0]?.count ?? 0,
    revenueChangePercent: previousRevenue > 0 ? ((monthlyRevenue - previousRevenue) / previousRevenue) * 100 : null,
    salesByDay: dates.days.map((date) => ({ date, amount: amountsByDate.get(date) ?? 0 })),
    monthlyTarget: null,
    recentProducts: products.map(({ _id, name, category, price, quantity, availability }) => ({
      id: _id.toHexString(),
      name: name ? { en: name.en, ar: name.ar } : null,
      category,
      price,
      quantity,
      availability,
    })),
  }
}

export async function loadCafeDashboard(userId: string) {
  if (!Types.ObjectId.isValid(userId)) {
    throw ApiError.badRequest('user_id is invalid', 'INVALID_USER_ID')
  }

  const cafeId = new Types.ObjectId(userId)
  const active = { cafeId, status: { $in: activeOrderStatuses } }
  const past = { cafeId, status: { $in: pastOrderStatuses } }
  const recentOrders = (filter: typeof active | typeof past) => Order.find(filter)
    .select('_id createdAt status totalAmount producerId')
    .sort({ createdAt: -1, _id: -1 })
    .limit(recentCafeOrderLimit)
    .lean()

  const [activeOrderCount, activeOrders, pastOrders] = await Promise.all([
    Order.countDocuments(active),
    recentOrders(active),
    recentOrders(past),
  ])

  const ownerIds = [...new Set([...activeOrders, ...pastOrders].map(({ producerId }) => String(producerId)))]
  const profiles = ownerIds.length
    ? await Producer.find({ ownerId: { $in: ownerIds } }).select('ownerId name.en name.ar').lean()
    : []
  const names = new Map(profiles.map(({ ownerId, name }) => [String(ownerId), name]))

  function summarizeOrder({ _id, createdAt, status, totalAmount, producerId }: (typeof activeOrders)[number]) {
    const name = names.get(String(producerId))
    return {
      id: _id.toHexString(),
      createdAt: createdAt.toISOString(),
      status,
      totalAmount,
      producerName: name ? { en: name.en, ar: name.ar } : null,
    }
  }

  return {
    currency: 'SAR',
    activeOrderCount,
    recentActiveOrders: activeOrders.map(summarizeOrder),
    recentPastOrders: pastOrders.map(summarizeOrder),
  }
}
