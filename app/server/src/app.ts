import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { clerkMiddleware } from '@clerk/express'
import { env } from './config/env.js'
import { apiRouter } from './routes.js'
import { requestId } from './middleware/request-id.js'
import { errorHandler, notFound } from './middleware/error-handler.js'

/**
 * Builds the Express app: global middleware, routes, then 404 + errors.
 * This file does NOT listen on a port and does NOT connect to MongoDB.
 */
export const app = express()

app.use(helmet())
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }))
app.use(requestId)
// Profile submissions include verification documents as data URLs. Keep this
// above two base64-encoded 1 MB files, but do not make it unbounded.
app.use(express.json({ limit: '6mb' }))
app.use(cookieParser())

// Clerk must run before every route that calls getAuth(req).
app.use(clerkMiddleware())

app.use('/api', apiRouter)
app.use(notFound)
app.use(errorHandler)
