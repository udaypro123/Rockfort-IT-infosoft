import mongoose from 'mongoose';
const materialRequestSchema = new mongoose.Schema({
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    engineerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    materialId: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    quantity: { type: Number, min: 0.000001, required: true },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
    idempotencyKey: { type: String, trim: true, required: true },
    approvalHistory: [{
            reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            decision: { type: String, enum: ['APPROVED', 'REJECTED'], required: true },
            comment: { type: String, trim: true, default: '' },
            reviewedAt: { type: Date, default: Date.now },
        }],
}, { timestamps: true });
materialRequestSchema.index({ organizationId: 1, idempotencyKey: 1 }, { unique: true });
export const MaterialRequest = mongoose.models.MaterialRequest ||
    mongoose.model('MaterialRequest', materialRequestSchema);
