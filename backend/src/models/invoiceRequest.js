import mongoose from 'mongoose'

const { Schema } = mongoose

/** What the customer typed after paying (NIF, e-mail) for one payment batch; done = the prompt is closed, the invoice may be issued. */
const schema = new Schema({
  tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  batchId: { type: String, required: true },
  nif: { type: String, default: '' },
  email: { type: String, default: '' },
  done: { type: Boolean, default: false },
}, { timestamps: true })
schema.index({ tenantId: 1, batchId: 1 }, { unique: true })

export default mongoose.model('InvoiceRequest', schema)
