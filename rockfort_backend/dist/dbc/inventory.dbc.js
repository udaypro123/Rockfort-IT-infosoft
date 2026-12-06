import mongoose from 'mongoose';
import { Material } from '../models/inventory.model.js';
import { MaterialRequest } from '../models/material-request.model.js';
import { Project } from '../models/project.model.js';
import { notificationService } from './notification.dbc.js';
import { StockMovement } from '../models/stock-movement.model.js';
import { projectIdsContain, visibleProjectIds } from './project-access.dbc.js';
function scope(actor) {
    if (!actor)
        throw new Error('UNAUTHORIZED');
    return actor.role === 'SUPER_ADMIN'
        ? {}
        : { organizationId: actor.organizationId };
}
export class InventoryService {
    async listMaterials(actor, options = {}) {
        const filter = scope(actor);
        if (options.search) {
            filter.$or = [
                { name: { $regex: options.search, $options: 'i' } },
                { sku: { $regex: options.search, $options: 'i' } },
                { unit: { $regex: options.search, $options: 'i' } },
            ];
        }
        const page = Math.max(1, options.page ?? 1);
        const limit = Math.min(100, Math.max(1, options.limit ?? 20));
        const sortField = options.sortBy === 'quantity' ||
            options.sortBy === 'sku'
            ? options.sortBy
            : 'name';
        const sort = { [sortField]: options.sortOrder === 'desc' ? -1 : 1 };
        const [materials, total] = await Promise.all([
            Material.find(filter)
                .sort(sort)
                .skip((page - 1) * limit)
                .limit(limit),
            Material.countDocuments(filter),
        ]);
        return { materials, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    }
    async listMaterialRequests(actor) {
        const filter = actor?.role === 'SUPER_ADMIN'
            ? {}
            : { organizationId: actor?.organizationId };
        const projectIds = await visibleProjectIds(actor);
        if (projectIds !== null)
            filter.projectId = { $in: projectIds };
        if (actor?.role === 'SITE_ENGINEER')
            filter.engineerId = actor.id;
        return MaterialRequest.find(filter)
            .populate('projectId', 'name')
            .populate('materialId', 'name sku unit')
            .sort({ createdAt: -1 });
    }
    async createMaterial(actor, input) {
        if (!actor?.organizationId)
            throw new Error('ORGANIZATION_REQUIRED');
        return Material.create({ ...input, organizationId: actor.organizationId });
    }
    async adjustStock(actor, materialId, adjustment, idempotencyKey) {
        if (!actor)
            throw new Error('UNAUTHORIZED');
        if (!mongoose.isValidObjectId(materialId))
            throw new Error('NOT_FOUND');
        if (!Number.isFinite(adjustment))
            throw new Error('INVALID_ADJUSTMENT');
        const filter = {
            _id: materialId,
            ...scope(actor),
        };
        if (adjustment < 0) {
            filter.$expr = {
                $gte: [
                    { $subtract: ['$quantity', '$reserved'] },
                    Math.abs(adjustment),
                ],
            };
        }
        if (!actor.organizationId)
            throw new Error('ORGANIZATION_REQUIRED');
        try {
            await StockMovement.create({
                organizationId: actor.organizationId,
                materialId,
                actorId: actor.id,
                type: adjustment < 0 ? 'CONSUMPTION' : 'ADJUSTMENT',
                quantity: adjustment,
                idempotencyKey,
            });
        }
        catch (error) {
            if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
                throw new Error('DUPLICATE_MOVEMENT', { cause: error });
            }
            throw error;
        }
        const material = await Material.findOneAndUpdate(filter, { $inc: { quantity: adjustment } }, { returnDocument: 'after' });
        if (!material) {
            await StockMovement.deleteOne({
                organizationId: actor.organizationId,
                idempotencyKey,
            });
            throw new Error('INSUFFICIENT_STOCK');
        }
        return material;
    }
    async requestMaterial(actor, input) {
        if (!actor?.organizationId)
            throw new Error('ORGANIZATION_REQUIRED');
        const project = await Project.findOne({
            _id: input.projectId,
            organizationId: actor.organizationId,
        });
        if (!project)
            throw new Error('PROJECT_NOT_FOUND');
        if (!projectIdsContain(await visibleProjectIds(actor), input.projectId)) {
            throw new Error('PROJECT_NOT_FOUND');
        }
        const material = await Material.findOne({
            _id: input.materialId,
            organizationId: actor.organizationId,
        });
        if (!material)
            throw new Error('MATERIAL_NOT_FOUND');
        try {
            return await MaterialRequest.create({
                organizationId: actor.organizationId,
                projectId: input.projectId,
                engineerId: actor.id,
                materialId: input.materialId,
                quantity: input.quantity,
                idempotencyKey: input.idempotencyKey,
            });
        }
        catch (error) {
            if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
                throw new Error('DUPLICATE_REQUEST', { cause: error });
            }
            throw error;
        }
    }
    async reserveInventoryAtomically(materialId, organizationId, quantity) {
        return Material.findOneAndUpdate({
            _id: materialId,
            organizationId,
            $expr: { $gte: [{ $subtract: ['$quantity', '$reserved'] }, quantity] },
        }, { $inc: { reserved: quantity } }, { returnDocument: 'after' });
    }
    async reviewMaterialRequest(actor, requestId, decision, comment = '') {
        if (!mongoose.isValidObjectId(requestId))
            throw new Error('NOT_FOUND');
        if (!actor?.role || ![
            'SUPER_ADMIN',
            'ORGANIZATION_ADMIN',
            'SUB_ORGANIZATION_ADMIN',
            'PROJECT_MANAGER',
        ].includes(actor.role)) {
            throw new Error('FORBIDDEN');
        }
        const request = await MaterialRequest.findOne({
            _id: requestId,
            ...scope(actor),
            status: 'PENDING',
        });
        if (!request)
            throw new Error('NOT_FOUND');
        if (!projectIdsContain(await visibleProjectIds(actor), request.projectId.toString())) {
            throw new Error('NOT_FOUND');
        }
        const historyEntry = {
            reviewerId: new mongoose.Types.ObjectId(actor.id),
            decision,
            comment,
            reviewedAt: new Date(),
        };
        if (decision === 'APPROVED') {
            const material = await this.reserveInventoryAtomically(request.materialId.toString(), request.organizationId.toString(), request.quantity);
            if (!material)
                throw new Error('INSUFFICIENT_STOCK');
            const movementKey = `material-request:${request.id}:approved`;
            try {
                await StockMovement.create({
                    organizationId: request.organizationId,
                    materialId: request.materialId,
                    actorId: actor.id,
                    type: 'RESERVATION',
                    quantity: request.quantity,
                    idempotencyKey: movementKey,
                });
            }
            catch (error) {
                await Material.findOneAndUpdate({ _id: request.materialId, organizationId: request.organizationId }, { $inc: { reserved: -request.quantity } });
                if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
                    throw new Error('NOT_PENDING', { cause: error });
                }
                throw error;
            }
            const updated = await MaterialRequest.findOneAndUpdate({ _id: requestId, organizationId: request.organizationId, status: 'PENDING' }, { $set: { status: 'APPROVED' }, $push: { approvalHistory: historyEntry } }, { returnDocument: 'after' });
            if (!updated) {
                await StockMovement.deleteOne({
                    organizationId: request.organizationId,
                    idempotencyKey: movementKey,
                });
                await Material.findOneAndUpdate({ _id: request.materialId, organizationId: request.organizationId }, { $inc: { reserved: -request.quantity } });
                throw new Error('NOT_PENDING');
            }
            request.status = updated.status;
        }
        else {
            const updated = await MaterialRequest.findOneAndUpdate({ _id: requestId, organizationId: request.organizationId, status: 'PENDING' }, { $set: { status: 'REJECTED' }, $push: { approvalHistory: historyEntry } }, { returnDocument: 'after' });
            if (!updated)
                throw new Error('NOT_PENDING');
            request.status = updated.status;
        }
        await notificationService.createActivity(actor?.id ?? '', request.organizationId.toString(), `MATERIAL_REQUEST_${decision}`, 'MaterialRequest', request.id, { decision });
        await notificationService.createNotification({
            organizationId: request.organizationId.toString(),
            recipientId: request.engineerId.toString(),
            type: 'APPROVAL',
            title: `Material request ${decision.toLowerCase()}`,
            message: `Your material request was ${decision.toLowerCase()}`,
            resourceType: 'MaterialRequest',
            resourceId: request.id,
        });
        return request;
    }
}
export const inventoryService = new InventoryService();
