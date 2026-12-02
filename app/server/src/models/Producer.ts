import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { localizedTextSchema } from './LocalizedText.js'
import { producerVerificationSchema, verificationStatuses } from './ProducerVerification.js'

/**
 * Public catalog profile for a producer.
 *
 * `ownerId` links the profile to the User account that manages it. It is
 * optional with a sparse unique index so demo fixtures and documents created
 * before this link existed remain valid. Once every producer has an owner,
 * change it to `required: true`.
 *
 * `description` is optional because the current onboarding form does not
 * collect it. The public routes return an empty localized text until the
 * producer adds one through `PUT /api/v1/producers/me/profile`.
 */
const producerSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
      sparse: true,
    },
    name: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema },
    city: { type: String, required: true, trim: true, index: true },
    logoUrl: { type: String, trim: true },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    status: {
      type: String,
      enum: verificationStatuses,
      default: 'pending',
      required: true,
      index: true,
    },
    email: { type: String, select: false },
    verificationDocuments: { type: [String], select: false, default: [] },
    verificationApplication: { type: producerVerificationSchema, select: false },
  },
  { timestamps: true },
)

producerSchema.index({ 'verificationApplication._id': 1 }, { unique: true, sparse: true })

export type ProducerDocument = HydratedDocument<InferSchemaType<typeof producerSchema>>

export const Producer = model('Producer', producerSchema)
