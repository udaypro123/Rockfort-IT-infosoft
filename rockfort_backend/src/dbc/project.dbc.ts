import mongoose from 'mongoose'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { Project } from '../models/project.model.js'
import { User } from '../models/user.model.js'
import { Contractor } from '../models/contractor.model.js'
import { Task } from '../models/task.model.js'
import { Expense } from '../models/expense.model.js'
import { MaterialRequest } from '../models/material-request.model.js'
import { notificationService } from './notification.dbc.js'
import { socketService } from './socket.dbc.js'

function organizationFilter(actor: AuthRequest['user']) {
  if (!actor) throw new Error('UNAUTHORIZED')
  return actor.role === 'SUPER_ADMIN'
    ? {}
    : { organizationId: actor.organizationId }
}

export class ProjectService {
  async listProjects(
    actor: AuthRequest['user'],
    options: {
      search?: string
      status?: string
      sortBy?: string
      sortOrder?: 'asc' | 'desc'
      page?: number
      limit?: number
    } = {},
  ) {
    const filter: Record<string, unknown> = organizationFilter(actor)
    if (actor?.role === 'CONTRACTOR') {
      const contractor = await Contractor.findOne({
        userId: actor.id,
        organizationId: actor.organizationId,
      }).select('assignedProjects')
      filter._id = { $in: contractor?.assignedProjects ?? [] }
    }
    if (options.status) filter.status = options.status
    if (options.search) {
      filter.$or = [
        { name: { $regex: options.search, $options: 'i' } },
        { location: { $regex: options.search, $options: 'i' } },
        { description: { $regex: options.search, $options: 'i' } },
      ]
    }
    const page = Math.max(1, options.page ?? 1)
    const limit = Math.min(100, Math.max(1, options.limit ?? 20))
    const sortField =
      options.sortBy === 'name' ||
      options.sortBy === 'budget' ||
      options.sortBy === 'startDate'
        ? options.sortBy
        : 'createdAt'
    const sort = { [sortField]: options.sortOrder === 'asc' ? 1 : -1 }
    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate('team', 'name email role')
        .sort(sort as never)
        .skip((page - 1) * limit)
        .limit(limit),
      Project.countDocuments(filter),
    ])
    return {
      projects,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    }
  }

  async getProject(actor: AuthRequest['user'], projectId: string) {
    if (!mongoose.isValidObjectId(projectId)) throw new Error('NOT_FOUND')
    const filter: Record<string, unknown> = {
      _id: projectId,
      ...organizationFilter(actor),
    }
    if (actor?.role === 'CONTRACTOR') {
      const contractor = await Contractor.findOne({
        userId: actor.id,
        organizationId: actor.organizationId,
      }).select('assignedProjects')
      const assigned = (contractor?.assignedProjects ?? [])
        .map((id: { toString(): string }) => id.toString())
        .includes(projectId)
      if (!assigned) return null
    }
    return Project.findOne(filter).populate('team', 'name email role')
  }

  async createProject(
    actor: AuthRequest['user'],
    input: {
      organizationId?: string
      name: string
      location: string
      description?: string
      budget?: number
      startDate: string
      expectedCompletionDate: string
      team?: string[]
      status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED'
      phases?: Array<{
        name: string
        startDate?: string
        endDate?: string
        milestones?: Array<{ name: string; dueDate?: string }>
      }>
    },
  ) {
    if (!actor) throw new Error('UNAUTHORIZED')
    if (actor.role === 'SUPER_ADMIN') {
      if (!input.organizationId || !mongoose.isValidObjectId(input.organizationId)) {
        throw new Error('SUPER_ADMIN_ORGANIZATION_REQUIRED')
      }
    }
    const organizationIdValue = actor.role === 'SUPER_ADMIN'
      ? input.organizationId
      : actor.organizationId
    if (!organizationIdValue) throw new Error('ORGANIZATION_REQUIRED')
    const organizationId = new mongoose.Types.ObjectId(organizationIdValue)
    if (!actor.organizationId && actor.role !== 'SUPER_ADMIN') throw new Error('ORGANIZATION_REQUIRED')
    const startDate = new Date(input.startDate)
    const expectedCompletionDate = new Date(input.expectedCompletionDate)
    if (
      Number.isNaN(startDate.getTime())
      || Number.isNaN(expectedCompletionDate.getTime())
      || expectedCompletionDate < startDate
    ) {
      throw new Error('INVALID_PROJECT_DATES')
    }

    const team = input.team ?? []
    if (team.length) {
      const validTeamUsers = await User.countDocuments({
        _id: { $in: team },
        organizationId,
      })
      if (validTeamUsers !== team.length) throw new Error('TEAM_OUTSIDE_ORGANIZATION')
    }

    const project = await Project.create({
      organizationId,
      name: input.name,
      location: input.location,
      description: input.description ?? '',
      budget: input.budget ?? 0,
      startDate: new Date(input.startDate),
      expectedCompletionDate: new Date(input.expectedCompletionDate),
      team,
      status: input.status ?? 'PLANNING',
      phases: (input.phases ?? []).map((phase) => ({
        name: phase.name,
        startDate: phase.startDate ? new Date(phase.startDate) : undefined,
        endDate: phase.endDate ? new Date(phase.endDate) : undefined,
        milestones: (phase.milestones ?? []).map((milestone) => ({
          name: milestone.name,
          dueDate: milestone.dueDate ? new Date(milestone.dueDate) : undefined,
        })),
      })),
    })
    socketService.emitToProject(project.id.toString(), 'project.created', {
      projectId: project.id,
    })
    await notificationService.createActivity(
      actor.id,
      organizationId.toString(),
      'PROJECT_CREATED',
      'Project',
      project.id,
      { name: project.name, status: project.status },
    )
    for (const memberId of team) {
      await notificationService.createNotification({
        organizationId: organizationId.toString(),
        recipientId: memberId,
        type: 'ASSIGNMENT',
        title: 'Added to project',
        message: `You were added to ${project.name}`,
        resourceType: 'Project',
        resourceId: project.id,
      })
    }
    return project
  }

  async updateProject(
    actor: AuthRequest['user'],
    projectId: string,
    input: {
      name?: string
      location?: string
      description?: string
      budget?: number
      startDate?: string
      expectedCompletionDate?: string
      team?: string[]
      status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED'
      phases?: Array<{
        name: string
        startDate?: string
        endDate?: string
        milestones?: Array<{ name: string; dueDate?: string }>
      }>
    },
  ) {
    if (!actor) throw new Error('UNAUTHORIZED')
    if (!mongoose.isValidObjectId(projectId)) throw new Error('NOT_FOUND')
    const project = await Project.findOne({
      _id: projectId,
      ...organizationFilter(actor),
    })
    if (!project) throw new Error('NOT_FOUND')
    if (input.team?.length) {
      const validTeamUsers = await User.countDocuments({
        _id: { $in: input.team },
        organizationId: project.organizationId,
      })
      if (validTeamUsers !== input.team.length) throw new Error('TEAM_OUTSIDE_ORGANIZATION')
    }
    const nextStartDate = input.startDate !== undefined
      ? new Date(input.startDate)
      : project.startDate
    const nextCompletionDate = input.expectedCompletionDate !== undefined
      ? new Date(input.expectedCompletionDate)
      : project.expectedCompletionDate
    if (
      Number.isNaN(nextStartDate.getTime())
      || Number.isNaN(nextCompletionDate.getTime())
      || nextCompletionDate < nextStartDate
    ) {
      throw new Error('INVALID_PROJECT_DATES')
    }

    if (input.name !== undefined) project.name = input.name
    if (input.location !== undefined) project.location = input.location
    if (input.description !== undefined) project.description = input.description
    if (input.budget !== undefined) project.budget = input.budget
    if (input.startDate !== undefined) project.startDate = new Date(input.startDate)
    if (input.expectedCompletionDate !== undefined) project.expectedCompletionDate = new Date(input.expectedCompletionDate)
    if (input.team !== undefined) project.team = input.team
    if (input.status !== undefined) project.status = input.status
    if (input.phases !== undefined) {
      project.phases = input.phases.map((phase) => ({
        name: phase.name,
        startDate: phase.startDate ? new Date(phase.startDate) : undefined,
        endDate: phase.endDate ? new Date(phase.endDate) : undefined,
        milestones: (phase.milestones ?? []).map((milestone) => ({
          name: milestone.name,
          dueDate: milestone.dueDate ? new Date(milestone.dueDate) : undefined,
        })),
      })) as never
    }
    await project.save()
    await notificationService.createActivity(
      actor.id,
      project.organizationId.toString(),
      'PROJECT_UPDATED',
      'Project',
      project.id,
      { status: project.status },
    )
    socketService.emitToProject(project.id.toString(), 'project.updated', {
      projectId: project.id,
    })
    return project
  }

  async deleteProject(actor: AuthRequest['user'], projectId: string) {
    if (!actor) throw new Error('UNAUTHORIZED')
    if (!mongoose.isValidObjectId(projectId)) throw new Error('NOT_FOUND')
    const project = await Project.findOneAndDelete({
      _id: projectId,
      ...organizationFilter(actor),
    })
    if (!project) throw new Error('NOT_FOUND')
    const projectOrganizationId = project.organizationId.toString()
    await Promise.all([
      Task.deleteMany({ organizationId: projectOrganizationId, projectId: projectId }),
      Expense.deleteMany({ organizationId: projectOrganizationId, projectId: projectId }),
      MaterialRequest.deleteMany({ organizationId: projectOrganizationId, projectId: projectId }),
      Contractor.updateMany(
        { organizationId: projectOrganizationId },
        { $pull: { assignedProjects: projectId, agreedCosts: { projectId } } },
      ),
    ])
    await notificationService.createActivity(
      actor.id,
      projectOrganizationId,
      'PROJECT_DELETED',
      'Project',
      projectId,
    )
    return { deleted: true }
  }
}

export const projectService = new ProjectService()
