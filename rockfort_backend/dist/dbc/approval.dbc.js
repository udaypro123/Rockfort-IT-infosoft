import mongoose from 'mongoose';
import { Contractor } from '../models/contractor.model.js';
import { Project } from '../models/project.model.js';
import { notificationService } from './notification.dbc.js';
import { projectIdsContain, visibleProjectIds } from './project-access.dbc.js';
export class ApprovalService {
    async reviewInvoice(actor, invoiceId, decision, comment = '') {
        if (!mongoose.isValidObjectId(invoiceId))
            throw new Error('NOT_FOUND');
        const contractorFilter = {
            'invoices._id': invoiceId,
        };
        if (actor?.role !== 'SUPER_ADMIN') {
            if (!actor?.organizationId)
                throw new Error('ORGANIZATION_REQUIRED');
            contractorFilter.organizationId = actor.organizationId;
        }
        const contractor = await Contractor.findOne(contractorFilter);
        if (!contractor)
            throw new Error('NOT_FOUND');
        const invoice = contractor.invoices.find((item) => item.id === invoiceId);
        if (!invoice)
            throw new Error('NOT_FOUND');
        if (!projectIdsContain(await visibleProjectIds(actor), invoice.projectId.toString())) {
            throw new Error('NOT_FOUND');
        }
        if (invoice.status !== 'SUBMITTED')
            throw new Error('NOT_PENDING');
        invoice.status = decision;
        invoice.approvalHistory.push({
            reviewerId: new mongoose.Types.ObjectId(actor.id),
            decision,
            comment,
            reviewedAt: new Date(),
        });
        await contractor.save();
        const invoiceOrganizationId = contractor.organizationId?.toString()
            ?? actor?.organizationId
            ?? '';
        await notificationService.createActivity(actor.id, invoiceOrganizationId, `INVOICE_${decision}`, 'Invoice', invoiceId, { decision, comment });
        await notificationService.createNotification({
            organizationId: invoiceOrganizationId,
            recipientId: contractor.userId.toString(),
            type: 'APPROVAL',
            title: `Invoice ${decision.toLowerCase()}`,
            message: `An invoice was ${decision.toLowerCase()} by ${actor.name}`,
            resourceType: 'Invoice',
            resourceId: invoiceId,
        });
        return invoice;
    }
    async reviewMilestone(actor, projectId, phaseId, milestoneId, decision, comment = '') {
        if (![projectId, phaseId, milestoneId].every((id) => mongoose.isValidObjectId(id))) {
            throw new Error('NOT_FOUND');
        }
        const projectFilter = {
            _id: projectId,
        };
        if (actor?.role !== 'SUPER_ADMIN') {
            if (!actor?.organizationId)
                throw new Error('ORGANIZATION_REQUIRED');
            projectFilter.organizationId = actor.organizationId;
        }
        const project = await Project.findOne(projectFilter);
        if (!project)
            throw new Error('NOT_FOUND');
        if (!projectIdsContain(await visibleProjectIds(actor), projectId)) {
            throw new Error('NOT_FOUND');
        }
        const phase = project.phases.find((item) => item.id === phaseId);
        if (!phase)
            throw new Error('NOT_FOUND');
        const milestone = phase.milestones.find((item) => item.id === milestoneId);
        if (!milestone)
            throw new Error('NOT_FOUND');
        if (milestone.status !== 'PENDING')
            throw new Error('NOT_PENDING');
        milestone.status = decision === 'APPROVED' ? 'COMPLETED' : 'REJECTED';
        milestone.approvalHistory.push({
            reviewerId: new mongoose.Types.ObjectId(actor.id),
            decision,
            comment,
            reviewedAt: new Date(),
        });
        await project.save();
        await notificationService.createActivity(actor.id, project.organizationId.toString(), `MILESTONE_${decision}`, 'Milestone', milestoneId, { projectId, phaseId, decision, comment });
        return milestone;
    }
}
export const approvalService = new ApprovalService();
