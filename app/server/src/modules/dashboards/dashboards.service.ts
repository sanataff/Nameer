import { Types } from 'mongoose'
import { ApiError } from '../../lib/ApiError.js'
import { Order, orderStatuses, type OrderStatus } from '../../models/Order.js'
import { Producer } from '../../models/Producer.js'
import { Product } from '../../models/Product.js'
import { ACCOUNT_STATUSES, User, type AccountStatus } from '../../models/User.js'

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
    businessName: profile?.name ? { en: profile.name.en, ar: profile.name.ar } : null,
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

function businessDisplayName(profile: unknown): string | null {
  if (typeof profile !== 'object' || !profile || !('businessName' in profile)) return null
  return typeof profile.businessName === 'string' ? profile.businessName.trim() || null : null
}

export async function loadAdminDashboard() {
  const recentLimit = 5
  const newestFirst = { createdAt: -1, _id: -1 } as const
  const [accountGroups, orderGroups, approvedProducers, pendingVerificationApplications, stores, orders] =
    await Promise.all([
      User.aggregate<{ _id: AccountStatus; count: number }>([
        // Admin accounts are platform staff, not marketplace accounts, so the
        // dashboard totals match the business-only admin user list.
        { $match: { role: { $in: ['producer', 'cafe'] } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Order.aggregate<{ _id: OrderStatus; count: number; completedValue: number }>([
        { $group: {
          _id: '$status',
          count: { $sum: 1 },
          completedValue: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$totalAmount', 0] } },
        } },
      ]),
      Producer.countDocuments({ status: 'approved', ownerId: { $ne: null } }),
      Producer.countDocuments({
        'verificationApplication._id': { $exists: true },
        'verificationApplication.status': 'pending',
      }),
      User.find({ role: { $in: ['producer', 'cafe'] } })
        .select('_id role status createdAt profile.businessName').sort(newestFirst).limit(recentLimit).lean(),
      Order.find()
        .select('_id cafeId status totalAmount createdAt').sort(newestFirst).limit(recentLimit).lean(),
    ])

  const cafeNames = new Map(
    stores.filter(({ role }) => role === 'cafe')
      .map(({ _id, profile }) => [_id.toHexString(), businessDisplayName(profile)]),
  )
  const cafeIds = [...new Set(orders.map(({ cafeId }) => cafeId.toHexString()))]
    .filter((id) => !cafeNames.has(id))
  const cafes = cafeIds.length
    ? await User.find({ _id: { $in: cafeIds }, role: 'cafe' }).select('_id profile.businessName').lean()
    : []
  for (const { _id, profile } of cafes) {
    cafeNames.set(_id.toHexString(), businessDisplayName(profile))
  }
  const accountCounts = new Map(accountGroups.map(({ _id, count }) => [_id, count]))
  const orderCounts = new Map(orderGroups.map(({ _id, count }) => [_id, count]))

  return {
    currency: 'SAR',
    totalAccounts: accountGroups.reduce((total, { count }) => total + count, 0),
    approvedProducers,
    pendingVerificationApplications,
    totalOrders: orderGroups.reduce((total, { count }) => total + count, 0),
    completedOrderValue: orderGroups.find(({ _id }) => _id === 'completed')?.completedValue ?? 0,
    accountCountsByStatus: Object.fromEntries(ACCOUNT_STATUSES.map((status) => [status, accountCounts.get(status) ?? 0])),
    orderCountsByStatus: Object.fromEntries(orderStatuses.map((status) => [status, orderCounts.get(status) ?? 0])),
    recentStores: stores.map(({ _id, profile, role, status, createdAt }) => ({
      id: _id.toHexString(), businessName: businessDisplayName(profile), role, status, createdAt: createdAt.toISOString(),
    })),
    recentOrders: orders.map(({ _id, cafeId, status, totalAmount, createdAt }) => ({
      id: _id.toHexString(), cafeName: cafeNames.get(cafeId.toHexString()) ?? null,
      status, totalAmount, createdAt: createdAt.toISOString(),
    })),
  }
}
