import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { localizedTextSchema } from './LocalizedText.js'

/**
 * TODO(F1.4): `ownerId` now exists but is optional until every producer has an
 * owner. Remaining work:
 *
 * - Upsert the producer's `Producer` document from `completeProfile` (see the
 *   TODO in `modules/auth/auth.service.ts`); until then `/producers/me/profile`
 *   returns 404 because no document has an `ownerId`.
 * - Once existing documents are backfilled, make `ownerId` required.
 * - `catalogProducerFixtures` and `seed-catalog.ts` have no owner, which is why
 *   the field is optional + `sparse` (several unowned fixtures would otherwise
 *   collide on the unique index). Document the chosen approach in
 *   `app/server/README.md`.
 * - Keep `email` and `verificationDocuments` private (`select: false`). The
 *   public route must select only name, description, city, logoUrl, rating and
 *   the approval flag; never return verification material.
 * - `status`, `rating`, and verification data are server/admin-owned. A profile
 *   edit must not let the client set them.
 */
const producerSchema = new Schema(
  {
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
    /**
     * The User account that owns this producer profile. Optional for now so the
     * catalog fixtures and existing documents remain valid; make it required
     * after the onboarding upsert and backfill are in place.
     */
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
      sparse: true,
    },
    email: { type: String, select: false },
    verificationDocuments: { type: [String], select: false, default: [] },
  },
  { timestamps: true },
)

export type ProducerDocument = HydratedDocument<InferSchemaType<typeof producerSchema>>

export const Producer = model('Producer', producerSchema)
