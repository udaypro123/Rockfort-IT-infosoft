import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Contractor } from '../models/contractor.model.js';
import { Project } from '../models/project.model.js';
import { ProjectDocument } from '../models/document.model.js';
import { notificationService } from './notification.dbc.js';
async function requireDocumentAccess(actor, projectId) {
    if (!actor)
        throw new Error('UNAUTHORIZED');
    if (!mongoose.isValidObjectId(projectId))
        throw new Error('NOT_FOUND');
    if (actor.role === 'SUPER_ADMIN') {
        const project = await Project.findById(projectId);
        if (!project)
            throw new Error('NOT_FOUND');
        return project;
    }
    if (!actor.organizationId)
        throw new Error('NOT_FOUND');
    const project = await Project.findOne({
        _id: projectId,
        organizationId: actor.organizationId,
    });
    if (!project)
        throw new Error('NOT_FOUND');
    if (actor.role === 'CONTRACTOR') {
        const contractor = await Contractor.findOne({
            organizationId: actor.organizationId,
            userId: actor.id,
            assignedProjects: projectId,
        });
        if (!contractor)
            throw new Error('FORBIDDEN');
    }
    return project;
}
export class DocumentService {
    async listDocuments(actor, projectId) {
        await requireDocumentAccess(actor, projectId);
        if (actor?.role === 'SUPER_ADMIN') {
            return ProjectDocument.find({ projectId })
                .populate('uploadedBy', 'name email role')
                .sort({ createdAt: -1 });
        }
        return ProjectDocument.find({
            organizationId: actor?.organizationId,
            projectId,
        })
            .populate('uploadedBy', 'name email role')
            .sort({ createdAt: -1 });
    }
    async createDocument(actor, projectId, category, name, file) {
        if (!actor)
            throw new Error('UNAUTHORIZED');
        const project = await requireDocumentAccess(actor, projectId);
        if (actor?.role === 'CONTRACTOR') {
            throw new Error('FORBIDDEN');
        }
        try {
            const document = await ProjectDocument.create({
                organizationId: project.organizationId,
                projectId: project.id,
                uploadedBy: actor.id,
                name: name.trim(),
                originalName: file.originalname,
                category,
                mimeType: file.mimetype,
                size: file.size,
                storedName: file.filename,
            });
            await notificationService.createActivity(actor.id, project.organizationId.toString(), 'DOCUMENT_UPLOADED', 'Document', document.id, { projectId: project.id, category, name: document.name });
            await notificationService.createNotification({
                organizationId: project.organizationId.toString(),
                recipientId: actor.id,
                type: 'DOCUMENT',
                title: 'Document uploaded',
                message: `${document.name} was uploaded to ${project.name}`,
                resourceType: 'Document',
                resourceId: document.id,
            });
            return document;
        }
        catch (error) {
            await fs.unlink(path.resolve(env.UPLOAD_DIRECTORY, file.filename)).catch(() => undefined);
            throw error;
        }
    }
    async getDocumentForDownload(actor, documentId) {
        if (!mongoose.isValidObjectId(documentId))
            throw new Error('NOT_FOUND');
        const document = await ProjectDocument.findById(documentId);
        if (!document)
            throw new Error('NOT_FOUND');
        await requireDocumentAccess(actor, document.projectId.toString());
        return document;
    }
    async deleteDocument(actor, documentId) {
        if (!actor)
            throw new Error('UNAUTHORIZED');
        if (!mongoose.isValidObjectId(documentId))
            throw new Error('NOT_FOUND');
        if (!['SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'].includes(actor.role)) {
            throw new Error('FORBIDDEN');
        }
        const document = await ProjectDocument.findById(documentId);
        if (!document)
            throw new Error('NOT_FOUND');
        await requireDocumentAccess(actor, document.projectId.toString());
        await fs.unlink(path.resolve(env.UPLOAD_DIRECTORY, document.storedName)).catch(() => undefined);
        await document.deleteOne();
    }
}
export const documentService = new DocumentService();
