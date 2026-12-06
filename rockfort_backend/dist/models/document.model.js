import mongoose from 'mongoose';
export const DOCUMENT_CATEGORIES = [
    'BLUEPRINT',
    'INVOICE',
    'SITE_PHOTO',
    'CONTRACT',
    'REPORT',
    'OTHER',
];
const projectDocumentSchema = new mongoose.Schema({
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
    uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    name: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true },
    category: { type: String, enum: DOCUMENT_CATEGORIES, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 1 },
    storedName: { type: String, required: true },
}, { timestamps: true });
projectDocumentSchema.index({ organizationId: 1, projectId: 1, createdAt: -1 });
export const ProjectDocument = mongoose.models.ProjectDocument ||
    mongoose.model('ProjectDocument', projectDocumentSchema);
