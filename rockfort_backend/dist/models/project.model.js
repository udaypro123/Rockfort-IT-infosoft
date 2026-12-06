import mongoose from 'mongoose';
export const PROJECT_STATUSES = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED'];
const milestoneSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    dueDate: { type: Date },
    status: { type: String, enum: ['PENDING', 'COMPLETED', 'REJECTED'], default: 'PENDING' },
    approvalHistory: [{
            reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            decision: { type: String, enum: ['APPROVED', 'REJECTED'], required: true },
            comment: { type: String, trim: true, default: '' },
            reviewedAt: { type: Date, default: Date.now },
        }],
});
const phaseSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    startDate: { type: Date },
    endDate: { type: Date },
    milestones: { type: [milestoneSchema], default: [] },
});
const projectSchema = new mongoose.Schema({
    organizationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
    },
    name: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    budget: { type: Number, min: 0, default: 0 },
    startDate: { type: Date, required: true },
    expectedCompletionDate: { type: Date, required: true },
    team: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    status: { type: String, enum: PROJECT_STATUSES, default: 'PLANNING' },
    phases: { type: [phaseSchema], default: [] },
}, { timestamps: true });
projectSchema.index({ organizationId: 1, status: 1 });
projectSchema.index({ organizationId: 1, name: 1 });
projectSchema.index({ organizationId: 1, location: 1 });
export const Project = mongoose.models.Project ||
    mongoose.model('Project', projectSchema);
