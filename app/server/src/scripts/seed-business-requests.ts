import { Types } from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import { env } from '../config/env.js'
import { BusinessRequest } from '../models/BusinessRequest.js'

// MOCK DATA copied from the original dashboard for local demos. Owner IDs are fictional.
const fixtureStart = new Date()
const fixtures = [
  {
    _id: new Types.ObjectId('653000000000000000000001'),
    cafeId: new Types.ObjectId('653000000000000000000101'),
    business: { en: "Rosa Café", ar: "مقهى روزا" },
    title: { en: "Supplier wanted for weekly pastries", ar: "مطلوب مورد للمخبوزات الأسبوعية" },
    description: { en: "Looking for a local supplier of fresh pastries for the café's weekly needs.", ar: "نبحث عن مورد محلي للمخبوزات الطازجة لتلبية احتياجات المقهى الأسبوعية." },
    product: { en: "Assorted pastries", ar: "مخبوزات متنوعة" },
    delivery: { en: "Weekly, starting next week", ar: "أسبوعياً، بدءاً من الأسبوع القادم" },
    location: { en: "Riyadh · Al Olaya", ar: "الرياض · العليا" },
    quantity: 50,
    unitPrice: 12,
  },
  {
    _id: new Types.ObjectId('653000000000000000000002'),
    cafeId: new Types.ObjectId('653000000000000000000102'),
    business: { en: "Dallah Café", ar: "مقهى دلة" },
    title: { en: "Multigrain bread for breakfast", ar: "توريد خبز الحبوب للفطور" },
    description: { en: "The café needs a regular supply of fresh multigrain bread for its breakfast menu.", ar: "يحتاج المقهى إلى توريد منتظم لخبز الحبوب الطازج لقائمة الفطور." },
    product: { en: "Multigrain bread", ar: "خبز الحبوب" },
    delivery: { en: "Daily, starting next week", ar: "يومياً، بدءاً من الأسبوع القادم" },
    location: { en: "Riyadh · Al Malqa", ar: "الرياض · الملقا" },
    quantity: 35,
    unitPrice: 8,
  },
  {
    _id: new Types.ObjectId('653000000000000000000003'),
    cafeId: new Types.ObjectId('653000000000000000000103'),
    business: { en: "Saha Restaurant", ar: "مطعم ساحة" },
    title: { en: "Date bites for an upcoming event", ar: "كرات تمر لفعالية قادمة" },
    description: { en: "Looking for a dessert supplier to provide refreshments for a private restaurant event.", ar: "نبحث عن مورد للحلويات لتجهيز ضيافة فعالية خاصة في المطعم." },
    product: { en: "Date bites", ar: "كرات التمر" },
    delivery: { en: "Before the event, date to be agreed", ar: "قبل الفعالية، يُحدَّد الموعد بالاتفاق" },
    location: { en: "Riyadh · Hittin", ar: "الرياض · حطين" },
    quantity: 120,
    unitPrice: 25,
  },
]

if (env.NODE_ENV !== 'development') {
  throw new Error('Business request fixtures can only be seeded in development')
}

try {
  await connectDB(env.MONGODB_URI)
  await BusinessRequest.bulkWrite(fixtures.map(({ _id, ...request }, index) => {
    const createdAt = new Date(fixtureStart.getTime() - index)
    return {
      updateOne: {
        filter: { _id },
        update: { $setOnInsert: { ...request, createdAt, updatedAt: createdAt } },
        upsert: true,
        // Keep timestamps on existing fixtures stable when the script is rerun.
        timestamps: false,
      },
    }
  }))
  console.log('[seed] sample business requests saved')
} finally {
  await disconnectDB()
}
