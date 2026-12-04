import { Schema, Types, type InferSchemaType } from 'mongoose'

export const verificationDecisions = ['approved', 'rejected'] as const
export const verificationStatuses = ['pending', ...verificationDecisions] as const
export const verificationReasonMaxLength = 1000

const verificationDocumentSchema = new Schema(
  {
    fileName: { type: String, required: true, trim: true, maxlength: 255 },
    mimeType: { type: String, required: true, enum: ['application/pdf', 'image/jpeg', 'image/png'] },
    dataUrl: { type: String, required: true, maxlength: 2_000_000 },
  },
  { _id: false },
)

const verificationDetailsSchema = new Schema(
  {
    authorizationType: { type: String, required: true, trim: true, maxlength: 50 },
    authorizationNumber: { type: String, required: true, trim: true, maxlength: 80 },
    authorizationExpiry: { type: String, required: true, trim: true, maxlength: 30 },
    authorizationDocument: { type: verificationDocumentSchema, required: true },
    healthCertificateNumber: { type: String, required: true, trim: true, maxlength: 80 },
    healthCertificateExpiry: { type: String, required: true, trim: true, maxlength: 30 },
    healthCertificateDocument: { type: verificationDocumentSchema, required: true },
  },
  { _id: false },
)

const verificationReviewSchema = new Schema(
  {
    reviewedAt: { type: Date, required: true },
    reviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: false, trim: true, maxlength: verificationReasonMaxLength },
  },
  { _id: false },
)

export const producerVerificationSchema = new Schema({
  _id: { type: Schema.Types.ObjectId, required: true, default: () => new Types.ObjectId() },
  details: { type: verificationDetailsSchema, required: true },
  status: { type: String, enum: verificationStatuses, required: true, default: 'pending' },
  submittedAt: { type: Date, required: true, default: Date.now },
  review: { type: verificationReviewSchema },
})

producerVerificationSchema.pre('validate', function () {
  if (this.status === 'pending' && this.review) {
    this.invalidate('review', 'A pending application cannot have a review')
  }
  if (this.status !== 'pending' && !this.review) {
    this.invalidate('review', 'A decided application requires a review')
  }
})

export type ProducerVerification = InferSchemaType<typeof producerVerificationSchema>
