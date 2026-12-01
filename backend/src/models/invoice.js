import mongoose from 'mongoose'

const { Schema } = mongoose

/** One fiscal document asked of the invoicing provider (central server only): FR for money received, NC for a refund of it. */
const invoiceSchema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  key: { type: String, required: true }, // FR:<sale id> / NC:<refund sale id>: the same money can never be queued twice
  kind: { type: String, enum: ['FR', 'NC'], required: true },
  batchId: String,
  saleIds: [{ type: Schema.Types.ObjectId, ref: 'Sale' }],
  nettedRefundIds: [{ type: Schema.Types.ObjectId, ref: 'Sale' }], // refunded before issuing: already taken off the amount
  parentId: { type: Schema.Types.ObjectId, ref: 'Invoice' }, // NC: the FR it corrects
  amount: { type: Number, required: true },
  method: String,
  description: String,
  lines: [{ _id: false, category: String, description: String, amount: Number }], // per machine/service, for the TOC item of each
  saleDate: Date,
  nif: { type: String, default: '' },
  email: { type: String, default: '' },
  // review = the provider may or may not have created the document (it has no idempotency): never retried by itself
  status: { type: String, enum: ['pending', 'issuing', 'issued', 'error', 'review'], default: 'pending' },
  docId: String,
  docNo: String,
  attempts: { type: Number, default: 0 },
  nextTryAt: { type: Date, default: Date.now },
  error: { type: String, default: '' },
  emailedAt: Date,
  atSentAt: Date,
  issuedAt: Date,
}, { timestamps: true })
invoiceSchema.index({ tenantId: 1, key: 1 }, { unique: true })

export default mongoose.model('Invoice', invoiceSchema)
