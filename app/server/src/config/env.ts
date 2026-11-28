import 'dotenv/config'
import { z } from 'zod'

/**
 * Validates environment variables once at boot so the server fails fast with a
 * clear message instead of crashing later with an undefined secret or database
 * URI. Secrets stay in `.env` and must never be committed.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),

  CLERK_PUBLISHABLE_KEY: z.string().min(1, 'CLERK_PUBLISHABLE_KEY is required'),
  CLERK_SECRET_KEY: z.string().min(1, 'CLERK_SECRET_KEY is required'),
  CLERK_WEBHOOK_SECRET: z.string().min(1).optional(),

  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  // Legacy custom-auth setting, still read by lib/password.ts.
  // Remove this and lib/password.ts when the Clerk migration is complete.
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n')

  console.error(
    `Invalid environment configuration. Copy app/server/.env.example to app/server/.env and fill in the missing values.\n${details}`,
  )
  process.exit(1)
}

export const env = parsed.data
