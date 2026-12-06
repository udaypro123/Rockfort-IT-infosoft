import mongoose from 'mongoose'

const materialSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true },
    quantity: { type: Number, min: 0, default: 0 },
    reserved: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true },
)

materialSchema.index({ organizationId: 1, sku: 1 }, { unique: true })
materialSchema.index({ organizationId: 1, name: 1 })
materialSchema.index({ organizationId: 1, quantity: 1 })

export const Material =
  mongoose.models.Material ||
  mongoose.model('Material', materialSchema)
