import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { PROJECT_STATUSES } from '../models/project.model.js'
import { approvalService } from '../dbc/approval.dbc.js'
import { projectService } from '../dbc/project.dbc.js'
import { isOneOf, isOptionalString, isRecord, isString, coerceNumber } from '../utils/validation.js'

type ProjectInput = Parameters<typeof projectService.createProject>[1]
type PhaseInput = NonNullable<ProjectInput['phases']>[number]

function getPhase(value: unknown): PhaseInput | null {
  if (!isRecord(value) || !isString(value.name, 1)) return null
  const { startDate, endDate, milestones } = value
  if (!isOptionalString(startDate) || !isOptionalString(endDate)) return null

  let parsedMilestones: NonNullable<PhaseInput['milestones']> | undefined
  if (milestones !== undefined) {
    if (!Array.isArray(milestones)) return null
    parsedMilestones = []
    for (const milestone of milestones) {
      if (!isRecord(milestone) || !isString(milestone.name, 1)) return null
      if (!isOptionalString(milestone.dueDate)) return null
      parsedMilestones.push({
        name: milestone.name.trim(),
        dueDate: milestone.dueDate?.trim(),
      })
    }
  }

  return {
    name: value.name.trim(),
    startDate: startDate?.trim(),
    endDate: endDate?.trim(),
    milestones: parsedMilestones,
  }
}

function getProjectInput(body: unknown): ProjectInput | null {
  if (!isRecord(body)) return null
  const {
    organizationId,
    name,
    location,
    description,
    budget,
    startDate,
    expectedCompletionDate,
    team,
    status,
    phases,
  } = body
  const parsedBudget = budget === undefined ? undefined : coerceNumber(budget)
  if (
    !isString(name, 2, 160)
    || !isString(location, 2, 160)
    || !isOptionalString(description, 5000)
    || !isString(startDate, 1)
    || !isString(expectedCompletionDate, 1)
    || (budget !== undefined && (parsedBudget === undefined || parsedBudget < 0))
    || (status !== undefined && !isOneOf(status, PROJECT_STATUSES))
  ) {
    return null
  }

  let parsedTeam: string[] | undefined
  if (team !== undefined) {
    if (!Array.isArray(team)) return null
    parsedTeam = []
    for (const memberId of team) {
      if (typeof memberId !== 'string') return null
      parsedTeam.push(memberId)
    }
  }

  if (phases !== undefined && !Array.isArray(phases)) return null
  const parsedPhases: PhaseInput[] = []
  for (const phase of Array.isArray(phases) ? phases : []) {
    const parsedPhase = getPhase(phase)
    if (!parsedPhase) return null
    parsedPhases.push(parsedPhase)
  }

  return {
    organizationId: typeof organizationId === 'string' ? organizationId.trim() : undefined,
    name: name.trim(),
    location: location.trim(),
    description: description?.trim(),
    budget: parsedBudget,
    startDate: startDate.trim(),
    expectedCompletionDate: expectedCompletionDate.trim(),
    team: parsedTeam,
    status,
    phases: phases === undefined ? undefined : parsedPhases,
  }
}

function getMilestoneReviewInput(body: unknown) {
  if (!isRecord(body)) return null
  const { decision, comment } = body
  if (
    !isOneOf(decision, ['APPROVED', 'REJECTED'])
    || !isOptionalString(comment, 2000)
  ) {
    return null
  }
  return { decision, comment: comment?.trim() }
}

function getProjectUpdateInput(body: unknown): {
  name?: string
  location?: string
  description?: string
  budget?: number
  startDate?: string
  expectedCompletionDate?: string
  team?: string[]
  status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED'
  phases?: PhaseInput[]
} | null {
  if (!isRecord(body)) return null
  const input: {
    name?: string
    location?: string
    description?: string
    budget?: number
    startDate?: string
    expectedCompletionDate?: string
    team?: string[]
    status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED'
    phases?: PhaseInput[]
  } = {}
  if (body.name !== undefined) {
    if (!isString(body.name, 2, 160)) return null
    input.name = body.name.trim()
  }
  if (body.location !== undefined) {
    if (!isString(body.location, 2, 160)) return null
    input.location = body.location.trim()
  }
  if (body.description !== undefined) {
    if (!isOptionalString(body.description, 5000)) return null
    input.description = body.description?.trim()
  }
  if (body.budget !== undefined) {
    const budget = coerceNumber(body.budget)
    if (budget === undefined || budget < 0) return null
    input.budget = budget
  }
  if (body.startDate !== undefined) {
    if (!isString(body.startDate, 1)) return null
    input.startDate = body.startDate.trim()
  }
  if (body.expectedCompletionDate !== undefined) {
    if (!isString(body.expectedCompletionDate, 1)) return null
    input.expectedCompletionDate = body.expectedCompletionDate.trim()
  }
  if (body.status !== undefined) {
    if (!isOneOf(body.status, PROJECT_STATUSES)) return null
    input.status = body.status
  }
  if (body.team !== undefined) {
    if (!Array.isArray(body.team) || body.team.some((id) => typeof id !== 'string')) return null
    input.team = body.team as string[]
  }
  if (body.phases !== undefined) {
    if (!Array.isArray(body.phases)) return null
    input.phases = []
    for (const phase of body.phases) {
      const parsed = getPhase(phase)
      if (!parsed) return null
      input.phases.push(parsed)
    }
  }
  return input
}

// @desc List projects visible to the signed-in user
// @route GET /api/projects
// @access Private
export async function getProjects(req: AuthRequest, res: Response) {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined
  const status = typeof req.query.status === 'string' ? req.query.status : undefined
  const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined
  const sortOrder = req.query.sortOrder === 'asc' ? 'asc' as const : 'desc' as const
  const page = Number(req.query.page) || 1
  const limit = Number(req.query.limit) || 20
  const result = await projectService.listProjects(req.user, {
    search,
    status,
    sortBy,
    sortOrder,
    page,
    limit,
  })
  return res.status(200).json(result)
}

// @desc Get a project by ID
// @route GET /api/projects/:id
// @access Private
export async function getProjectById(req: AuthRequest, res: Response) {
  const projectId = typeof req.params.id === 'string' ? req.params.id : ''
  try {
    const project = await projectService.getProject(req.user, projectId)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    return res.status(200).json({ project })
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Project not found' })
    }
    return res.status(500).json({ message: 'Could not load project' })
  }
}

// @desc Create a project in the user's organization
// @route POST /api/projects
// @access Private - Admin or Project Manager
export async function addProject(req: AuthRequest, res: Response) {
  const input = getProjectInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid project data' })

  try {
    const project = await projectService.createProject(req.user, input)
    return res.status(201).json({ project })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'INVALID_PROJECT_DATES') {
        return res.status(400).json({ message: 'Expected completion date must be on or after the start date' })
      }
      if (error.message === 'TEAM_OUTSIDE_ORGANIZATION') {
        return res.status(400).json({ message: 'One or more team members belong to another organization' })
      }
      if (error.message === 'SUPER_ADMIN_ORGANIZATION_REQUIRED') {
        return res.status(400).json({ message: 'Select an organization before creating a project' })
      }
    }
    return res.status(500).json({ message: 'Could not create project' })
  }
}

export async function updateProject(req: AuthRequest, res: Response) {
  const input = getProjectUpdateInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid project data' })
  try {
    const projectId = typeof req.params.id === 'string' ? req.params.id : ''
    const project = await projectService.updateProject(req.user, projectId, input)
    return res.status(200).json({ project })
  } catch (error) {
    if (error instanceof Error && error.message === 'INVALID_PROJECT_DATES') {
      return res.status(400).json({ message: 'Expected completion date must be on or after the start date' })
    }
    if (error instanceof Error && error.message === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Project not found' })
    }
    if (error instanceof Error && error.message === 'TEAM_OUTSIDE_ORGANIZATION') {
      return res.status(400).json({ message: 'One or more team members belong to another organization' })
    }
    return res.status(500).json({ message: 'Could not update project' })
  }
}

export async function deleteProject(req: AuthRequest, res: Response) {
  try {
    const projectId = typeof req.params.id === 'string' ? req.params.id : ''
    await projectService.deleteProject(req.user, projectId)
    return res.status(200).json({ deleted: true })
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Project not found' })
    }
    return res.status(500).json({ message: 'Could not delete project' })
  }
}

// @desc Approve or reject a project milestone
// @route PATCH /api/projects/:id/phases/:phaseId/milestones/:milestoneId/review
// @access Private - Admin or Project Manager
export async function reviewProjectMilestone(req: AuthRequest, res: Response) {
  const input = getMilestoneReviewInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid milestone review' })

  try {
    const projectId = typeof req.params.id === 'string' ? req.params.id : ''
    const phaseId = typeof req.params.phaseId === 'string' ? req.params.phaseId : ''
    const milestoneId = typeof req.params.milestoneId === 'string' ? req.params.milestoneId : ''
    const milestone = await approvalService.reviewMilestone(
      req.user,
      projectId,
      phaseId,
      milestoneId,
      input.decision,
      input.comment,
    )
    return res.status(200).json({ milestone })
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_PENDING') {
      return res.status(409).json({ message: 'Milestone approval stage is already final' })
    }
    return res.status(404).json({ message: 'Milestone not found' })
  }
}
