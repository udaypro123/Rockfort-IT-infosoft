import mongoose from 'mongoose';
export const EXPENSE_TYPES = [
    'MATERIAL',
    'CONTRACTOR_PAYMENT',
    'LABOR',
    'EQUIPMENT',
    'TRANSPORT',
    'OTHER',
];
const expenseSchema = new mongoose.Schema({
    organizationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
    },
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        required: true,
    },
    description: { type: String, required: true, trim: true },
    type: { type: String, enum: EXPENSE_TYPES, required: true },
    amount: { type: Number, required: true, min: 0.000001 },
    expenseDate: { type: Date, required: true },
    contractorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contractor' },
    materialId: { type: mongoose.Schema.Types.ObjectId, ref: 'Material' },
    idempotencyKey: { type: String, required: true, trim: true },
}, { timestamps: true });
expenseSchema.index({ organizationId: 1, idempotencyKey: 1 }, { unique: true });
expenseSchema.index({ organizationId: 1, projectId: 1 });
export const Expense = mongoose.models.Expense ||
    mongoose.model('Expense', expenseSchema);
