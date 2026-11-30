import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { localizedTextSchema } from './LocalizedText.js'

export const productCategories = ['sweets', 'bakery', 'savory', 'beverages'] as const

const productSchema = new Schema(
  {
    producerId: { type: Schema.Types.ObjectId, ref: 'Producer', required: true, index: true },
    producerStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      required: true,
      index: true,
    },
    name: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, required: true },
    category: { type: String, enum: productCategories, required: true },
    price: { type: Number, min: 0, required: true },
    quantity: { type: Number, min: 0, required: true },
    isAvailable: { type: Boolean, default: true, required: true },
    rating: { type: Number, min: 0, max: 5, default: 0 },
  },
  { timestamps: true },
)

productSchema.index({ name: 'text', description: 'text' })
productSchema.index({ category: 1, createdAt: -1 })
productSchema.index({ price: 1 })

export type ProductDocument = HydratedDocument<InferSchemaType<typeof productSchema>>
export type ProductCategory = (typeof productCategories)[number]

export const Product = model('Product', productSchema)
