import { Expense } from '../models/expense.model.js';
import { MaterialRequest } from '../models/material-request.model.js';
import { Project } from '../models/project.model.js';
import { Task } from '../models/task.model.js';
import { User } from '../models/user.model.js';
import mongoose from 'mongoose';
import { Contractor } from '../models/contractor.model.js';
export class DashboardService {
    async getDashboard(actor, projectId) {
        const filter = actor?.role === 'SUPER_ADMIN'
            ? {}
            : { organizationId: actor?.organizationId };
        const projectFilter = { ...filter };
        const resourceFilter = { ...filter };
        let assignedProjectIds = [];
        if (actor?.role === 'CONTRACTOR') {
            const contractor = await Contractor.findOne({
                userId: actor.id,
                organizationId: actor.organizationId,
            }).select('assignedProjects');
            assignedProjectIds = contractor?.assignedProjects ?? [];
            projectFilter._id = { $in: assignedProjectIds };
            resourceFilter.projectId = { $in: assignedProjectIds };
        }
        if (projectId) {
            if (!mongoose.isValidObjectId(projectId))
                throw new Error('NOT_FOUND');
            if (actor?.role === 'CONTRACTOR'
                && !assignedProjectIds.some((id) => id.toString() === projectId)) {
                throw new Error('NOT_FOUND');
            }
            projectFilter._id = projectId;
            resourceFilter.projectId = projectId;
        }
        const [projects, tasks, contractorCount, materialRequestCount, expenses] = await Promise.all([
            Project.find(projectFilter).select('name status budget phases expectedCompletionDate'),
            Task.find(resourceFilter).select('status deadline'),
            User.countDocuments({ ...filter, role: 'CONTRACTOR', isActive: true }),
            MaterialRequest.countDocuments(resourceFilter),
            Expense.find(resourceFilter).select('projectId amount'),
        ]);
        const actualExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0);
        const estimatedBudget = projects.reduce((sum, project) => sum + project.budget, 0);
        const expenseTotals = new Map();
        for (const expense of expenses) {
            const projectId = expense.projectId.toString();
            expenseTotals.set(projectId, (expenseTotals.get(projectId) ?? 0) + expense.amount);
        }
        const overBudgetCount = projects.filter((project) => (expenseTotals.get(project.id) ?? 0) > project.budget).length;
        const openTasks = tasks.filter((task) => task.status !== 'DONE').length;
        const completedTasks = tasks.filter((task) => task.status === 'DONE').length;
        const now = Date.now();
        const delayedMilestones = projects.reduce((total, project) => (total + project.phases.reduce((phaseTotal, phase) => (phaseTotal + phase.milestones.filter((milestone) => milestone.status !== 'COMPLETED'
            && milestone.dueDate
            && milestone.dueDate.getTime() < now).length), 0)), 0);
        const allMilestones = projects.flatMap((project) => project.phases.flatMap((phase) => phase.milestones));
        const completedMilestones = allMilestones.filter((milestone) => milestone.status === 'COMPLETED').length;
        const projectProgress = allMilestones.length
            ? Math.round((completedMilestones / allMilestones.length) * 100)
            : tasks.length
                ? Math.round((completedTasks / tasks.length) * 100)
                : 0;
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
        };
    }
}
export const dashboardService = new DashboardService();
