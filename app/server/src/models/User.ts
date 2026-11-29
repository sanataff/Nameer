import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose'

export const ROLES = ['producer', 'cafe', 'admin'] as const
export type Role = (typeof ROLES)[number]

export const ACCOUNT_STATUSES = ['active', 'suspended'] as const
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number]

const userSchema = new Schema(
  {
    // Clerk's user id ("user_..."). Unique maps one Clerk identity to one profile.
    clerkId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, enum: [...ROLES], required: true },
    status: { type: String, enum: [...ACCOUNT_STATUSES], default: 'active' },
    // Role-specific business/license details collected after onboarding.
    // The API validates this with Zod before saving, so Mixed is safe here.
    profile: { type: Schema.Types.Mixed, default: null },
    profileCompleted: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
)

// Map Mongo's `_id`/`__v` to the API's `id` and never expose legacy secrets.
userSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    ret.id = String(ret._id)
    delete ret._id
    delete ret.__v
    delete ret.passwordHash
    return ret
  },
})

export type UserDocument = HydratedDocument<InferSchemaType<typeof userSchema>>

export const User = model('User', userSchema)
