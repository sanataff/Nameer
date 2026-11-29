import 'dotenv/config'
import { Types } from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import { env } from '../config/env.js'
import { catalogProductFixtures, catalogProducerFixtures } from '../modules/catalog/catalog.fixtures.js'
import { Product } from '../models/Product.js'
import { Producer } from '../models/Producer.js'

try {
  await connectDB(env.MONGODB_URI)

  await Producer.bulkWrite(
    catalogProducerFixtures.map(({ _id, ...producer }) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(_id) },
        update: { $set: producer },
        upsert: true,
      },
    })),
  )

  await Product.bulkWrite(
    catalogProductFixtures.map(({ _id, producerId, ...product }) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(_id) },
        update: {
          $set: {
            ...product,
            producerId: new Types.ObjectId(producerId),
          },
        },
        upsert: true,
      },
    })),
  )

  console.log('[seed] catalog fixtures inserted or updated')
} finally {
  await disconnectDB()
}
