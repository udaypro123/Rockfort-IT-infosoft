import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';
import { documentService } from '../dbc/document.dbc.js';
import { DOCUMENT_CATEGORIES } from '../models/document.model.js';
import { isOneOf } from '../utils/validation.js';
// @desc List documents for a project
// @route GET /api/documents
// @access Private
export async function getDocuments(req, res) {
    const projectId = typeof req.query.projectId === 'string'
        ? req.query.projectId
        : typeof req.params.projectId === 'string'
            ? req.params.projectId
            : '';
    if (!projectId)
        return res.status(400).json({ message: 'projectId is required' });
    try {
        const documents = await documentService.listDocuments(req.user, projectId);
        return res.status(200).json({ documents });
    }
    catch (error) {
        if (error instanceof Error) {
            if (error.message === 'FORBIDDEN')
                return res.status(403).json({ message: 'Document access is not assigned to this project' });
            if (error.message === 'NOT_FOUND')
                return res.status(404).json({ message: 'Project not found' });
        }
        return res.status(500).json({ message: 'Could not load documents' });
    }
}
// @desc Upload a document to a project
// @route POST /api/documents
// @access Private - Admin, Project Manager, or Site Engineer
export async function uploadDocument(req, res) {
    const projectId = typeof req.body.projectId === 'string'
        ? req.body.projectId
        : '';
    const category = typeof req.body.category === 'string'
        ? req.body.category
        : 'OTHER';
    const name = typeof req.body.name === 'string'
        ? req.body.name.trim()
        : '';
    if (!req.file)
        return res.status(400).json({ message: 'A document file is required' });
    if (!projectId)
        return res.status(400).json({ message: 'projectId is required' });
    if (!name)
        return res.status(400).json({ message: 'Document name is required' });
    if (!isOneOf(category, DOCUMENT_CATEGORIES)) {
        return res.status(400).json({ message: 'Invalid document category' });
    }
    const absolutePath = path.resolve(env.UPLOAD_DIRECTORY, req.file.filename);
    const handle = fs.openSync(absolutePath, 'r');
    const signature = Buffer.alloc(12);
    fs.readSync(handle, signature, 0, signature.length, 0);
    fs.closeSync(handle);
    const matchesPdf = signature.subarray(0, 5).toString() === '%PDF-';
    const matchesJpeg = signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff;
    const matchesPng = signature.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const matchesWebp = signature.subarray(0, 4).toString() === 'RIFF' && signature.subarray(8, 12).toString() === 'WEBP';
    const matchesOle = signature.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    const matchesZip = signature.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    if ((req.file.mimetype === 'application/pdf' && !matchesPdf)
        || (req.file.mimetype === 'image/jpeg' && !matchesJpeg)
        || (req.file.mimetype === 'image/png' && !matchesPng)
        || (req.file.mimetype === 'image/webp' && !matchesWebp)
        || (req.file.mimetype === 'application/msword' && !matchesOle)
        || (req.file.mimetype.startsWith('application/vnd.openxmlformats')
            && !matchesZip)) {
        fs.unlinkSync(absolutePath);
        return res.status(400).json({ message: 'File content does not match the declared type' });
    }
    try {
        const document = await documentService.createDocument(req.user, projectId, category, name, req.file);
        return res.status(201).json({ document });
    }
    catch (error) {
        if (error instanceof Error) {
            if (error.message === 'FORBIDDEN')
                return res.status(403).json({ message: 'You cannot upload documents to this project' });
            if (error.message === 'NOT_FOUND')
                return res.status(404).json({ message: 'Project not found' });
        }
        return res.status(500).json({ message: 'Could not upload document' });
    }
}
// @desc Download a document the user can access
// @route GET /api/documents/:id/download
// @access Private
export async function downloadDocument(req, res) {
    const documentId = typeof req.params.id === 'string'
        ? req.params.id
        : '';
    try {
        const document = await documentService.getDocumentForDownload(req.user, documentId);
        const absolutePath = path.resolve(env.UPLOAD_DIRECTORY, document.storedName);
        if (!fs.existsSync(absolutePath)) {
            return res.status(404).json({ message: 'Stored file not found' });
        }
        return res.download(absolutePath, document.originalName);
    }
    catch (error) {
        if (error instanceof Error) {
            if (error.message === 'FORBIDDEN')
                return res.status(403).json({ message: 'Document access is not assigned to this project' });
            if (error.message === 'NOT_FOUND')
                return res.status(404).json({ message: 'Document not found' });
        }
        return res.status(500).json({ message: 'Could not download document' });
    }
}
// @desc Delete an accessible project document
// @route DELETE /api/documents/:id
// @access Private - Admin or Project Manager
export async function removeDocument(req, res) {
    const documentId = typeof req.params.id === 'string'
        ? req.params.id
        : '';
    try {
        await documentService.deleteDocument(req.user, documentId);
        return res.status(200).json({ deleted: true });
    }
    catch (error) {
        if (error instanceof Error) {
            if (error.message === 'FORBIDDEN')
                return res.status(403).json({ message: 'You cannot delete this document' });
            if (error.message === 'NOT_FOUND')
                return res.status(404).json({ message: 'Document not found' });
        }
        return res.status(500).json({ message: 'Could not delete document' });
    }
}
