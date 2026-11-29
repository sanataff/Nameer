import 'dotenv/config'
import { clerkClient } from '@clerk/express'
import { connectDB, disconnectDB } from '../config/db.js'
import { env } from '../config/env.js'
import { User } from '../models/User.js'

async function seedAdmin(clerkUserId: string): Promise<void> {
  await connectDB(env.MONGODB_URI)

  try {
    const clerkUser = await clerkClient.users.getUser(clerkUserId)
    const primaryEmailAddress = clerkUser.emailAddresses.find(
      (address) => address.id === clerkUser.primaryEmailAddressId,
    )
    const emailAddress =
      primaryEmailAddress?.verification?.status === 'verified'
        ? primaryEmailAddress
        : clerkUser.emailAddresses.find(
            (address) => address.verification?.status === 'verified',
          )

    if (!emailAddress?.emailAddress) {
      throw new Error('The Clerk user must have a verified email address.')
    }

    const email = emailAddress.emailAddress.trim().toLowerCase()
    const existing = await User.findOne({
      $or: [{ clerkId: clerkUserId }, { email }],
    })

    if (existing) {
      if (existing.clerkId === clerkUserId && existing.role === 'admin') {
        console.log('This Clerk user is already provisioned as an admin.')
        return
      }

      throw new Error(
        'A Nameer account already uses this Clerk ID or email. Review it manually before granting admin access.',
      )
    }

    const name =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      clerkUser.username ||
      email.split('@')[0] ||
      'Nameer Admin'

    await User.create({
      clerkId: clerkUserId,
      email,
      name: name.length >= 2 ? name.slice(0, 80) : 'Nameer Admin',
      role: 'admin',
      status: 'active',
    })

    console.log(`Provisioned Clerk user ${clerkUserId} as a Nameer admin.`)
  } finally {
    await disconnectDB()
  }
}

const clerkUserId = process.argv[2]?.trim()

if (!clerkUserId || !clerkUserId.startsWith('user_')) {
  console.error('Usage: npm run seed:admin -- user_<Clerk user ID>')
  process.exitCode = 1
} else {
  void seedAdmin(clerkUserId).catch((error: unknown) => {
    console.error('[seed:admin] Failed to provision admin.', error)
    process.exitCode = 1
  })
}
