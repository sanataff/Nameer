import type { AccountStatus, Role } from '../models/User.js'

declare global {
  namespace Express {
    interface Request {
      /** Correlation id assigned by the requestId middleware. */
      id: string
      /**
       * Clerk user id ("user_...") set by requireClerk. Use this on routes that
       * must work before a local User exists, such as onboarding.
       */
      clerkUserId?: string
      /** Present only after requireUser has verified the Clerk session. */
      user?: {
        id: string
        clerkId: string
        email: string
        name: string
        role: Role
        status: AccountStatus
        profile: unknown
        profileCompleted: boolean
      }
    }
  }
}

export {}
