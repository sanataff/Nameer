import type { RequestHandler } from 'express'
import { clerkClient } from '@clerk/express'
import { ApiError } from '../../lib/ApiError.js'
import type { CompleteProfileInput, OnboardingInput } from './auth.schema.js'
import { completeProfile as completeProfileService, provisionUser } from './auth.service.js'

/**
 * Creates the local User for the signed-in Clerk identity. The client only
 * chooses the role; email and name come from Clerk, never from the request.
 */
export const onboard: RequestHandler = async (req, res, next) => {
  try {
    const clerkUserId = req.clerkUserId

    if (!clerkUserId) {
      throw ApiError.unauthorized('Sign in required')
    }

    const { role } = req.body as OnboardingInput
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
      throw new ApiError(422, 'EMAIL_REQUIRED', 'Your Clerk account needs a verified email address')
    }

    const email = emailAddress.emailAddress
    const rawName =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      clerkUser.username ||
      email.split('@')[0] ||
      'Nameer User'

    const name = rawName.length >= 2 ? rawName.slice(0, 80) : 'Nameer User'

    const user = await provisionUser({
      clerkId: clerkUserId,
      email,
      name,
      role,
    })

    res.status(201).json({ user })
  } catch (error) {
    next(error)
  }
}

/** Returns the local user attached by requireUser. */
export const me: RequestHandler = (req, res) => {
  res.json({ user: req.user })
}

/** Saves the role-specific details collected by the registration form. */
export const completeProfile: RequestHandler = async (req, res, next) => {
  try {
    const clerkId = req.user?.clerkId

    if (!clerkId) {
      throw ApiError.unauthorized('Sign in required')
    }

    const input = req.body as CompleteProfileInput
    const user = await completeProfileService(clerkId, input)

    res.json({ user })
  } catch (error) {
    next(error)
  }
}
