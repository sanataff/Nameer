import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
  type Types,
} from 'mongoose'

export const PRODUCT_CATEGORIES = ['sweets', 'bakery', 'savory', 'beverages'] as const
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]

export const PRODUCT_AVAILABILITIES = ['available', 'unavailable'] as const
export type ProductAvailability = (typeof PRODUCT_AVAILABILITIES)[number]

const localizedTextSchema = {
  en: { type: String, required: true, trim: true, maxlength: 80 },
  ar: { type: String, required: true, trim: true, maxlength: 80 },
}

const productSchema = new Schema(
  {
    producerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: localizedTextSchema,
    description: {
      en: { type: String, trim: true, maxlength: 2000, default: '' },
      ar: { type: String, trim: true, maxlength: 2000, default: '' },
    },
    category: {
      type: String,
      enum: [...PRODUCT_CATEGORIES],
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: Number.EPSILON,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'Quantity must be an integer',
      },
    },
    availability: {
      type: String,
      enum: [...PRODUCT_AVAILABILITIES],
      required: true,
    },
  },
  { timestamps: true },
)

productSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    ret.id = String(ret._id)
    delete ret._id
    delete ret.__v
    delete ret.producerId
    return ret
  },
})

export type ProductDocument = HydratedDocument<InferSchemaType<typeof productSchema>>

export interface ProductWithProducerId extends InferSchemaType<typeof productSchema> {
  producerId: Types.ObjectId
}

export const Product = model('Product', productSchema)
