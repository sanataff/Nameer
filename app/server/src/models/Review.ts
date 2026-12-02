import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
  type Types,
} from 'mongoose'

const reviewSchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    productIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
      required: true,
      default: undefined,
      validate: {
        validator: (productIds: Types.ObjectId[] | undefined) =>
          Array.isArray(productIds) &&
          productIds.length > 0 &&
          new Set(productIds.map(String)).size === productIds.length,
        message: 'Product references must be non-empty and unique',
      },
    },
    cafeId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be an integer',
      },
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true },
)

reviewSchema.index({ orderId: 1 }, { unique: true })

export type ReviewDocument = HydratedDocument<InferSchemaType<typeof reviewSchema>>

export const Review = model('Review', reviewSchema)
