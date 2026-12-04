import { Schema, model } from 'mongoose'

const businessOfferSchema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, ref: 'BusinessRequest', required: true },
    producerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    producerName: { type: String, required: true, trim: true, maxlength: 120 },
    details: { type: String, trim: true, required: true, maxlength: 2000 },
    unitPrice: { type: Number, required: true, min: 0.01, max: 1_000_000 },
    deliveryDays: { type: Number, required: true, min: 1, max: 365, validate: Number.isInteger },
    deliveryTime: { type: String, required: true, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
    providesDelivery: { type: Boolean, required: true },
  },
  { timestamps: true },
)

businessOfferSchema.index({ requestId: 1, producerId: 1 }, { unique: true })
businessOfferSchema.index({ requestId: 1, createdAt: -1, _id: -1 })

export const BusinessOffer = model('BusinessOffer', businessOfferSchema)
