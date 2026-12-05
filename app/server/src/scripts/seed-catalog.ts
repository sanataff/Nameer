import 'dotenv/config'
import { Types } from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import { env } from '../config/env.js'
import { catalogProductFixtures, catalogProducerFixtures } from '../modules/catalog/catalog.fixtures.js'
import { Product } from '../models/Product.js'
import { Producer } from '../models/Producer.js'
import { User } from '../models/User.js'

try {
  await connectDB(env.MONGODB_URI)

  // The public catalogue links products to producers through `Producer.ownerId`
  // (a User id), so each fixture producer needs a matching User account. The
  // fixture producer id is reused as the User id to keep the fixtures stable.
  await User.bulkWrite(
    catalogProducerFixtures.map((producer) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(producer._id) },
        update: {
          $set: {
            clerkId: `fixture:${producer._id}`,
            name: producer.name.en,
            email: producer.email,
            role: 'producer',
            status: 'active',
            profile: {
              businessName: producer.name.en,
              phone: '0500000000',
              city: producer.city,
              district: producer.city,
            },
            profileCompleted: true,
          },
        },
        upsert: true,
      },
    })),
  )

  await Producer.bulkWrite(
    catalogProducerFixtures.map(({ _id, ...producer }) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(_id) },
        update: {
          $set: {
            ...producer,
            ownerId: new Types.ObjectId(_id),
          },
        },
        upsert: true,
      },
    })),
  )

  await Product.bulkWrite(
    catalogProductFixtures.map((product) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(product._id) },
        update: {
          $set: {
            producerId: new Types.ObjectId(product.producerId),
            name: product.name,
            description: product.description,
            category: product.category,
            price: product.price,
            quantity: product.quantity,
            // The fixtures use `isAvailable`; the model stores `availability`.
            availability: product.isAvailable ? 'available' : 'unavailable',
            createdAt: product.createdAt,
            updatedAt: product.updatedAt,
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
