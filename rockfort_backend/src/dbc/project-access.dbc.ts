import mongoose from 'mongoose'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { Contractor } from '../models/contractor.model.js'
import { Project } from '../models/project.model.js'
import { Task } from '../models/task.model.js'

export async function visibleProjectIds(actor: AuthRequest['user']) {
  if (!actor) throw new Error('UNAUTHORIZED')

  if (actor.role === 'SUPER_ADMIN' || actor.role === 'ORGANIZATION_ADMIN' || actor.role === 'SUB_ORGANIZATION_ADMIN') {
    return null
  }

  if (actor.role === 'PROJECT_MANAGER') {
    return Project.find({
      organizationId: actor.organizationId,
      team: actor.id,
    }).distinct('_id')
  }

  if (actor.role === 'SITE_ENGINEER') {
    return Task.find({
      organizationId: actor.organizationId,
      assignees: actor.id,
    }).distinct('projectId')
  }

  const contractor = await Contractor.findOne({
    organizationId: actor.organizationId,
    userId: actor.id,
  }).select('assignedProjects')

  return contractor?.assignedProjects ?? []
}

export function projectIdsContain(
  projectIds: mongoose.Types.ObjectId[] | null,
  projectId: string,
) {
  return projectIds === null
    || projectIds.some((id) => id.toString() === projectId)
}
