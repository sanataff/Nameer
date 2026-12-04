import { Schema, model } from 'mongoose'
import { localizedTextSchema } from './LocalizedText.js'

const businessRequestSchema = new Schema(
  {
    cafeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    business: { type: localizedTextSchema, required: true },
    title: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, required: true },
    product: { type: localizedTextSchema, required: true },
    quantity: { type: Number, required: true, min: 1, max: 1_000_000, validate: Number.isInteger },
    delivery: { type: localizedTextSchema, required: true },
    location: { type: localizedTextSchema, required: true },
    unitPrice: { type: Number, required: true, min: 0.01, max: 1_000_000 },
  },
  { timestamps: true },
)

businessRequestSchema.index({ createdAt: -1, _id: -1 })
businessRequestSchema.index({ cafeId: 1, createdAt: -1, _id: -1 })

export const BusinessRequest = model('BusinessRequest', businessRequestSchema)
