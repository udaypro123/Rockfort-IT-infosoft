import mongoose from 'mongoose';
export const USER_ROLES = [
    'SUPER_ADMIN',
    'ORGANIZATION_ADMIN',
    'SUB_ORGANIZATION_ADMIN',
    'PROJECT_MANAGER',
    'SITE_ENGINEER',
    'CONTRACTOR',
];
const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Login must explicitly select the hash; normal user queries never return it.
    passwordHash: { type: String, required: true, select: false },
    passwordResetOtpHash: { type: String, select: false },
    passwordResetOtpExpiresAt: { type: Date, select: false },
    role: { type: String, enum: USER_ROLES, required: true },
    organizationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        default: null,
    },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });
// Supports filtering users by organization and role.
userSchema.index({ organizationId: 1, role: 1 });
export const User = mongoose.models.User || mongoose.model('User', userSchema);
