import mongoose from 'mongoose'

const stockMovementSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    materialId: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['ADJUSTMENT', 'CONSUMPTION', 'RESERVATION', 'RELEASE'], required: true },
    quantity: { type: Number, required: true },
    idempotencyKey: { type: String, required: true, trim: true },
  },
  { timestamps: true },
)

stockMovementSchema.index(
  { organizationId: 1, idempotencyKey: 1 },
  { unique: true },
)

export const StockMovement =
  mongoose.models.StockMovement ||
  mongoose.model('StockMovement', stockMovementSchema)
