import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { localizedTextSchema } from './LocalizedText.js'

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
    email: { type: String, select: false },
    verificationDocuments: { type: [String], select: false, default: [] },
  },
  { timestamps: true },
)

export type ProducerDocument = HydratedDocument<InferSchemaType<typeof producerSchema>>

export const Producer = model('Producer', producerSchema)
