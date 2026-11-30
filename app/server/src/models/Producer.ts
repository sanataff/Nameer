import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { localizedTextSchema } from './LocalizedText.js'

/**
 * TODO(F1.4): Link each producer profile to the account that owns it.
 *
 * Nothing currently connects a `Producer` to a `User`, so
 * `/producers/me/profile` has no safe way to scope reads and writes. Add a
 * unique owner reference, for example:
 *
 *   ownerId: {
 *     type: Schema.Types.ObjectId,
 *     ref: 'User',
 *     required: true,
 *     unique: true,
 *     index: true,
 *   }
 *
 * Hints:
 * - `catalogProducerFixtures` and `seed-catalog.ts` must then provide an owner
 *   (or the field stays optional for demo fixtures; if optional, use
 *   `unique: true, sparse: true` so several unowned fixtures do not collide on
 *   the unique index). Document the chosen approach in `app/server/README.md`.
 * - Existing documents need a migration/backfill before the field can be
 *   required; until then, treat a missing owner as "no producer profile".
 * - Keep `email` and `verificationDocuments` private (`select: false`). The
 *   public route must select only name, description, city, logoUrl, rating and
 *   the approval flag; never return verification material.
 * - `status`, `rating`, and verification data are server/admin-owned. A profile
 *   edit must not let the client set them.
 */
const producerSchema = new Schema(
  {

     ownerId: {
 type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,   },
    name: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, required: true },
    city: { type: String, required: true, trim: true, index: true },
    logoUrl: { type: String, trim: true },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      required: true,
      index: true,
    },
    email: { type: String, select: false },
    verificationDocuments: { type: [String], select: false, default: [] },
  },
  { timestamps: true },
)

export type ProducerDocument = HydratedDocument<InferSchemaType<typeof producerSchema>>

export const Producer = model('Producer', producerSchema)
