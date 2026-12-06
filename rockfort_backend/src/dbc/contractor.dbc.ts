import mongoose from 'mongoose'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { Contractor } from '../models/contractor.model.js'
import { Project } from '../models/project.model.js'
import { User } from '../models/user.model.js'
import { visibleProjectIds } from './project-access.dbc.js'

function scope(actor: AuthRequest['user']) {
  if (!actor) throw new Error('UNAUTHORIZED')
  return actor.role === 'SUPER_ADMIN'
    ? {}
    : { organizationId: actor.organizationId }
}

export class ContractorService {
  async listContractors(
    actor: AuthRequest['user'],
    options: {
      search?: string
      sortBy?: string
      sortOrder?: 'asc' | 'desc'
      page?: number
      limit?: number
    } = {},
  ) {
    if (actor?.role === 'CONTRACTOR') {
      const contractors = await Contractor.find({
        userId: actor.id,
        organizationId: actor.organizationId,
      })
        .populate('assignedProjects', 'name location status')
        .populate('userId', 'name email')
      return { contractors, pagination: { page: 1, limit: contractors.length, total: contractors.length, totalPages: 1 } }
    }
    const filter: Record<string, unknown> = scope(actor)
    if (actor?.role === 'PROJECT_MANAGER') {
      filter.assignedProjects = { $in: await visibleProjectIds(actor) ?? [] }
    }
    if (options.search) {
      filter.$or = [
        { companyName: { $regex: options.search, $options: 'i' } },
        { specialization: { $regex: options.search, $options: 'i' } },
        { contactPhone: { $regex: options.search, $options: 'i' } },
      ]
    }
    const page = Math.max(1, options.page ?? 1)
    const limit = Math.min(100, Math.max(1, options.limit ?? 20))
    const sortField = options.sortBy === 'companyName' ? 'companyName' : 'createdAt'
    const sort = { [sortField]: options.sortOrder === 'asc' ? 1 : -1 }
    const [contractors, total] = await Promise.all([
      Contractor.find(filter)
        .populate('assignedProjects', 'name location status')
        .populate('userId', 'name email')
        .sort(sort as never)
        .skip((page - 1) * limit)
        .limit(limit),
      Contractor.countDocuments(filter),
    ])
    return { contractors, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
  }

  async createContractor(
    actor: AuthRequest['user'],
    input: {
      userId: string
      companyName: string
      specialization?: string
      contactPhone?: string
      assignedProjects?: string[]
      agreedCosts?: Array<{ projectId: string; amount: number }>
    },
  ) {
    if (!actor?.organizationId) throw new Error('ORGANIZATION_REQUIRED')
    const user = await User.findOne({
      _id: input.userId,
      organizationId: actor.organizationId,
      role: 'CONTRACTOR',
    })
    if (!user) throw new Error('CONTRACTOR_USER_NOT_FOUND')

    if (input.assignedProjects?.length) {
      const projectCount = await Project.countDocuments({
        _id: { $in: input.assignedProjects },
        organizationId: actor.organizationId,
      })
      if (projectCount !== input.assignedProjects.length) {
        throw new Error('PROJECT_OUTSIDE_ORGANIZATION')
      }
    }

    return Contractor.create({
      organizationId: actor.organizationId,
      userId: input.userId,
      companyName: input.companyName,
      specialization: input.specialization ?? '',
      contactPhone: input.contactPhone ?? '',
      assignedProjects: input.assignedProjects ?? [],
      agreedCosts: input.agreedCosts ?? [],
    })
  }

  private async ownContractor(actor: AuthRequest['user']) {
    if (!actor) throw new Error('UNAUTHORIZED')
    const contractor = await Contractor.findOne({
      userId: actor.id,
      organizationId: actor.organizationId,
    })
    if (!contractor) throw new Error('NOT_FOUND')
    return contractor
  }

  async submitProgress(
    actor: AuthRequest['user'],
    input: { projectId: string; percentComplete: number; note?: string },
  ) {
    const contractor = await this.ownContractor(actor)
    if (!contractor.assignedProjects.map((id: { toString(): string }) => id.toString()).includes(input.projectId)) {
      throw new Error('PROJECT_NOT_ASSIGNED')
    }
    if (!mongoose.isValidObjectId(input.projectId)) throw new Error('NOT_FOUND')
    contractor.progress.push({
      projectId: new mongoose.Types.ObjectId(input.projectId),
      percentComplete: input.percentComplete,
      note: input.note ?? '',
    })
    await contractor.save()
    return contractor
  }

  async submitInvoice(
    actor: AuthRequest['user'],
    input: { projectId: string; amount: number },
  ) {
    const contractor = await this.ownContractor(actor)
    if (!contractor.assignedProjects.map((id: { toString(): string }) => id.toString()).includes(input.projectId)) {
      throw new Error('PROJECT_NOT_ASSIGNED')
    }
    if (!mongoose.isValidObjectId(input.projectId)) throw new Error('NOT_FOUND')
    contractor.invoices.push({
      projectId: new mongoose.Types.ObjectId(input.projectId),
      amount: input.amount,
    })
    await contractor.save()
    return contractor
  }
}

export const contractorService = new ContractorService()
