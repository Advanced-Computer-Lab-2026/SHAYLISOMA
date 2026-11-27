import mongoose from 'mongoose';
import { schemaOptions } from './schemaOptions.js';

// REQ-91: one durable attempt; no card data or raw provider responses are persisted.
// New shared contract: keep this model isolated in the shared-model PR (AGENTS.md 5.4).
const schema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'ExtraHoursRequest', required: true },
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicTerm', required: true },
    schedule: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentSchedule', required: true },
    scheduleVersion: { type: Number, required: true },
    originalWorkflow: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, enum: ['EGP'], default: 'EGP' },
    method: { type: String, enum: ['WALLET', 'STRIPE'], required: true },
    settlementOption: { type: String, enum: ['PAY_NOW'], default: 'PAY_NOW' },
    reference: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['PENDING', 'PAID_ACTIVATION_PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'],
      default: 'PENDING',
    },
    active: { type: Boolean, default: true },
    inFlight: { type: Boolean, default: true },
    stripeSessionId: { type: String, default: null },
    stripePaymentIntentId: { type: String, default: null },
    checkoutUrl: { type: String, default: null },
    // Stable provider parameters make interrupted session creation idempotently recoverable.
    returnUrl: { type: String, required: true },
    paidAt: { type: Date, default: null },
    activatedAt: { type: Date, default: null },
    activatedHours: { type: Number, default: 0 },
    addedCourses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Course' }],
    // A field called `type` must be declared as { type: String }: written bare, Mongoose reads
    // it as the type of the array element and refuses the event objects (REQ-91)
    events: [
      new mongoose.Schema(
        {
          type: { type: String },
          at: Date,
          providerEventId: String,
          actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          reason: String,
          walletTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'WalletTransaction' },
        },
        { _id: false },
      ),
    ],
  },
  schemaOptions(),
);
// Pending/captured/paid attempts reserve the request; failure/cancellation releases it.
schema.index({ request: 1 }, { unique: true, partialFilterExpression: { active: true } });
// Only one unsettled attempt per student/term: cumulative allowances cannot race.
schema.index(
  { student: 1, term: 1 },
  { unique: true, partialFilterExpression: { inFlight: true } },
);
schema.index({ student: 1, createdAt: -1 });
export const Payment = mongoose.model('Payment', schema);
