import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { authenticate, requireRoles } from '../middleware/auth.middleware.js';
import { downloadDocument, getDocuments, removeDocument, uploadDocument, } from '../controllers/document.controller.js';
const uploadDirectory = path.resolve(env.UPLOAD_DIRECTORY);
fs.mkdirSync(uploadDirectory, { recursive: true });
const storage = multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDirectory),
    filename: (_req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();
        callback(null, `${crypto.randomUUID()}${extension}`);
    },
});
const allowedMimeTypes = new Set([
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);
const upload = multer({
    storage,
    limits: { fileSize: 15 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
        if (!allowedMimeTypes.has(file.mimetype)) {
            callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
            return;
        }
        callback(null, true);
    },
});
export const documentRouter = Router();
documentRouter.use(authenticate);
documentRouter.get('/', getDocuments);
documentRouter.post('/', requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER', 'SITE_ENGINEER'), upload.single('file'), uploadDocument);
documentRouter.get('/:id/download', downloadDocument);
documentRouter.delete('/:id', requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'), removeDocument);
