import mongoose from 'mongoose'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { Contractor } from '../models/contractor.model.js'
import { Project } from '../models/project.model.js'
import { notificationService } from './notification.dbc.js'

export class ApprovalService {
  async reviewInvoice(
    actor: AuthRequest['user'],
    invoiceId: string,
    decision: 'APPROVED' | 'REJECTED',
    comment = '',
  ) {
    if (!actor?.organizationId) throw new Error('ORGANIZATION_REQUIRED')
    if (!mongoose.isValidObjectId(invoiceId)) throw new Error('NOT_FOUND')

    const contractor = await Contractor.findOne({
      organizationId: actor.organizationId,
      'invoices._id': invoiceId,
    })
    if (!contractor) throw new Error('NOT_FOUND')

    const invoice = contractor.invoices.find(
      (item: { id: string }) => item.id === invoiceId,
    )
    if (!invoice) throw new Error('NOT_FOUND')
    if (invoice.status !== 'SUBMITTED') throw new Error('NOT_PENDING')

    invoice.status = decision
    invoice.approvalHistory.push({
      reviewerId: new mongoose.Types.ObjectId(actor.id),
      decision,
      comment,
      reviewedAt: new Date(),
    })
    await contractor.save()
    await notificationService.createActivity(
      actor.id,
      actor.organizationId,
      `INVOICE_${decision}`,
      'Invoice',
      invoiceId,
      { decision, comment },
    )
    await notificationService.createNotification({
      organizationId: actor.organizationId,
      recipientId: contractor.userId.toString(),
      type: 'APPROVAL',
      title: `Invoice ${decision.toLowerCase()}`,
      message: `An invoice was ${decision.toLowerCase()} by ${actor.name}`,
      resourceType: 'Invoice',
      resourceId: invoiceId,
    })
    return invoice
  }

  async reviewMilestone(
    actor: AuthRequest['user'],
    projectId: string,
    phaseId: string,
    milestoneId: string,
    decision: 'APPROVED' | 'REJECTED',
    comment = '',
  ) {
    if (!actor?.organizationId) throw new Error('ORGANIZATION_REQUIRED')
    if (![projectId, phaseId, milestoneId].every((id) => mongoose.isValidObjectId(id))) {
      throw new Error('NOT_FOUND')
    }

    const project = await Project.findOne({
      _id: projectId,
      organizationId: actor.organizationId,
    })
    if (!project) throw new Error('NOT_FOUND')

    const phase = project.phases.find(
      (item: { id: string }) => item.id === phaseId,
    )
    if (!phase) throw new Error('NOT_FOUND')
    const milestone = phase.milestones.find(
      (item: { id: string }) => item.id === milestoneId,
    )
    if (!milestone) throw new Error('NOT_FOUND')
    if (milestone.status === 'COMPLETED') throw new Error('NOT_PENDING')

    milestone.status = decision === 'APPROVED' ? 'COMPLETED' : 'PENDING'
    milestone.approvalHistory.push({
      reviewerId: new mongoose.Types.ObjectId(actor.id),
      decision,
      comment,
      reviewedAt: new Date(),
    })
    await project.save()
    await notificationService.createActivity(
      actor.id,
      actor.organizationId,
      `MILESTONE_${decision}`,
      'Milestone',
      milestoneId,
      { projectId, phaseId, decision, comment },
    )
    return milestone
  }
}

export const approvalService = new ApprovalService()
