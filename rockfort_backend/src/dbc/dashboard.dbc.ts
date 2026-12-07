import type { AuthRequest } from '../middleware/auth.middleware.js'
import { Expense } from '../models/expense.model.js'
import { MaterialRequest } from '../models/material-request.model.js'
import { Project } from '../models/project.model.js'
import { Task } from '../models/task.model.js'
import { User } from '../models/user.model.js'
import mongoose from 'mongoose'
import { Contractor } from '../models/contractor.model.js'
import { Organization } from '../models/organization.model.js'
import { visibleProjectIds, projectIdsContain } from './project-access.dbc.js'

type DashboardMilestone = {
  status: 'PENDING' | 'COMPLETED' | 'REJECTED'
  dueDate?: Date
}

type DashboardPhase = {
  milestones: DashboardMilestone[]
}

type ContractorProgressSnapshot = {
  percentComplete: number
  updatedAt: Date
}

export class DashboardService {
  async getDashboard(actor: AuthRequest['user'], projectId?: string) {
    if (!actor) throw new Error('UNAUTHORIZED')
    const filter = actor?.role === 'SUPER_ADMIN'
      ? {}
      : { organizationId: actor?.organizationId }
    const projectFilter: Record<string, unknown> = { ...filter }
    const resourceFilter: Record<string, unknown> = { ...filter }
    const taskFilter: Record<string, unknown> = { ...resourceFilter }
    const materialRequestFilter: Record<string, unknown> = { ...resourceFilter }
    const assignedProjectIds = await visibleProjectIds(actor)
    if (assignedProjectIds !== null) {
      projectFilter._id = { $in: assignedProjectIds }
      resourceFilter.projectId = { $in: assignedProjectIds }
    }
    if (actor.role === 'SITE_ENGINEER' || actor.role === 'CONTRACTOR') {
      taskFilter.assignees = actor.id
    }
    if (actor.role === 'SITE_ENGINEER') {
      materialRequestFilter.engineerId = actor.id
    }
    if (projectId) {
      if (!mongoose.isValidObjectId(projectId)) throw new Error('NOT_FOUND')
      if (!projectIdsContain(assignedProjectIds, projectId)) {
        throw new Error('NOT_FOUND')
      }
      projectFilter._id = projectId
      if (assignedProjectIds !== null) {
        resourceFilter.projectId = { $in: assignedProjectIds, $eq: projectId }
      } else {
        resourceFilter.projectId = projectId
      }
      taskFilter.projectId = resourceFilter.projectId
      materialRequestFilter.projectId = resourceFilter.projectId
    }

    const contractorFilter: Record<string, unknown> = { ...filter }
    if (assignedProjectIds !== null) contractorFilter.assignedProjects = { $in: assignedProjectIds }
    if (actor.role === 'CONTRACTOR') contractorFilter.userId = actor.id
    const [projects, tasks, contractorRecords, materialRequestCount, expenses, teamMembers, organizations] = await Promise.all([
      Project.find(projectFilter).select('name status budget phases expectedCompletionDate'),
      Task.find(taskFilter).select('status deadline'),
      Contractor.find(contractorFilter).select('progress invoices'),
      MaterialRequest.countDocuments(materialRequestFilter),
      Expense.find(resourceFilter).select('projectId amount'),
      User.countDocuments({ ...filter, isActive: true }),
      actor.role === 'SUPER_ADMIN' ? Organization.countDocuments({}) : Promise.resolve(1),
    ])
    const contractorCount = contractorRecords.length
    const pendingInvoices = contractorRecords.reduce(
      (total, contractor) => total + contractor.invoices.filter((invoice: { status: string }) => invoice.status === 'SUBMITTED').length,
      0,
    )
    const progressEntries = contractorRecords.flatMap((contractor: {
      progress: ContractorProgressSnapshot[]
    }) =>
      contractor.progress.length
        ? [contractor.progress.reduce((latest, entry) =>
            entry.updatedAt.getTime() > latest.updatedAt.getTime() ? entry : latest,
          )]
        : [],
    )
    const contractorProgress = progressEntries.length
      ? Math.round(progressEntries.reduce((total, entry) => total + entry.percentComplete, 0) / progressEntries.length)
      : 0

    const actualExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0)
    const estimatedBudget = projects.reduce((sum, project) => sum + project.budget, 0)
    const expenseTotals = new Map<string, number>()

    for (const expense of expenses) {
      const projectId = expense.projectId.toString()
      expenseTotals.set(projectId, (expenseTotals.get(projectId) ?? 0) + expense.amount)
    }

    const overBudgetCount = projects.filter(
      (project) => (expenseTotals.get(project.id) ?? 0) > project.budget,
    ).length
    const openTasks = tasks.filter((task) => task.status !== 'DONE').length
    const completedTasks = tasks.filter((task) => task.status === 'DONE').length
    const now = Date.now()
    const delayedMilestones = projects.reduce((total, project) => (
      total + project.phases.reduce((phaseTotal: number, phase: DashboardPhase) => (
        phaseTotal + phase.milestones.filter((milestone) =>
          milestone.status !== 'COMPLETED'
          && milestone.dueDate
          && milestone.dueDate.getTime() < now,
        ).length
      ), 0)
    ), 0)
    const pendingMilestones = projects.reduce((total, project) => (
      total + project.phases.reduce((phaseTotal: number, phase: DashboardPhase) => (
        phaseTotal + phase.milestones.filter((milestone) => milestone.status === 'PENDING').length
      ), 0)
    ), 0)
    const allMilestones = projects.flatMap((project) =>
      project.phases.flatMap((phase: DashboardPhase) => phase.milestones),
    )
    const completedMilestones = allMilestones.filter(
      (milestone) => milestone.status === 'COMPLETED',
    ).length
    const projectProgress = allMilestones.length
      ? Math.round((completedMilestones / allMilestones.length) * 100)
      : tasks.length
        ? Math.round((completedTasks / tasks.length) * 100)
        : 0

    return {
      summary: {
        totalProjects: projects.length,
        activeSites: projects.filter((project) => project.status === 'ACTIVE').length,
        contractors: contractorCount,
        pendingTasks: openTasks,
        delayedMilestones,
        materialRequests: materialRequestCount,
        estimatedBudget,
        actualExpenses,
        budgetUtilization: estimatedBudget > 0
          ? Math.round((actualExpenses / estimatedBudget) * 100)
          : 0,
        overBudgetCount,
        overallProgress: projectProgress,
        completedTasks,
        assignedTasks: tasks.length,
        pendingApprovals: materialRequestCount + pendingInvoices + pendingMilestones,
        pendingInvoices,
        contractorProgress,
        teamMembers,
        organizations,
      },
      projectStatus: [
        { name: 'Planning', value: projects.filter((project) => project.status === 'PLANNING').length },
        { name: 'Active', value: projects.filter((project) => project.status === 'ACTIVE').length },
        { name: 'On hold', value: projects.filter((project) => project.status === 'ON_HOLD').length },
        { name: 'Completed', value: projects.filter((project) => project.status === 'COMPLETED').length },
      ],
      taskStatus: [
        { name: 'To do', value: tasks.filter((task) => task.status === 'TODO').length },
        { name: 'In progress', value: tasks.filter((task) => task.status === 'IN_PROGRESS').length },
        { name: 'Review', value: tasks.filter((task) => task.status === 'REVIEW').length },
        { name: 'Done', value: completedTasks },
      ],
    }
  }
}

export const dashboardService = new DashboardService()
