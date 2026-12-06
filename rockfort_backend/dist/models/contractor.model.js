import mongoose from 'mongoose';
const progressSchema = new mongoose.Schema({
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    percentComplete: { type: Number, min: 0, max: 100, required: true },
    note: { type: String, trim: true, default: '' },
}, { timestamps: true });
const invoiceSchema = new mongoose.Schema({
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    amount: { type: Number, min: 0, required: true },
    status: { type: String, enum: ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PAID'], default: 'SUBMITTED' },
    approvalHistory: [{
            reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            decision: { type: String, enum: ['APPROVED', 'REJECTED'], required: true },
            comment: { type: String, trim: true, default: '' },
            reviewedAt: { type: Date, default: Date.now },
        }],
}, { timestamps: true });
const contractorSchema = new mongoose.Schema({
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    companyName: { type: String, required: true, trim: true },
    specialization: { type: String, trim: true, default: '' },
    contactPhone: { type: String, trim: true, default: '' },
    agreedCosts: [{
            projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
            amount: { type: Number, min: 0, required: true },
        }],
    assignedProjects: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],
    workAssignments: [{ type: String, trim: true }],
    progress: { type: [progressSchema], default: [] },
    invoices: { type: [invoiceSchema], default: [] },
}, { timestamps: true });
contractorSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
contractorSchema.index({ organizationId: 1, companyName: 1 });
contractorSchema.index({ organizationId: 1, specialization: 1 });
export const Contractor = mongoose.models.Contractor ||
    mongoose.model('Contractor', contractorSchema);
