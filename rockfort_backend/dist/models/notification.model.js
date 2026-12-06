import mongoose from 'mongoose';
const notificationSchema = new mongoose.Schema({
    organizationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
    },
    recipientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    type: {
        type: String,
        enum: ['ASSIGNMENT', 'DEADLINE', 'APPROVAL', 'PROJECT_UPDATE', 'DOCUMENT', 'COMMENT'],
        required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    resourceType: { type: String, required: true, trim: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
    readAt: { type: Date, default: null },
}, { timestamps: true });
notificationSchema.index({ organizationId: 1, recipientId: 1, readAt: 1, createdAt: -1 });
export const Notification = mongoose.models.Notification ||
    mongoose.model('Notification', notificationSchema);
