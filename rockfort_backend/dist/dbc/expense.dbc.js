import mongoose from 'mongoose';
import { Expense } from '../models/expense.model.js';
import { Project } from '../models/project.model.js';
import { Contractor } from '../models/contractor.model.js';
import { Material } from '../models/inventory.model.js';
function scope(actor) {
    if (!actor)
        throw new Error('UNAUTHORIZED');
    return actor.role === 'SUPER_ADMIN'
        ? {}
        : { organizationId: actor.organizationId };
}
export class ExpenseService {
    async listExpenses(actor, projectId) {
        const filter = scope(actor);
        if (projectId) {
            if (!mongoose.isValidObjectId(projectId))
                throw new Error('NOT_FOUND');
            filter.projectId = projectId;
        }
        return Expense.find(filter)
            .populate('projectId', 'name budget')
            .populate('contractorId', 'companyName')
            .populate('materialId', 'name sku')
            .sort({ expenseDate: -1 });
    }
    async createExpense(actor, input) {
        if (!actor?.organizationId)
            throw new Error('ORGANIZATION_REQUIRED');
        if (!mongoose.isValidObjectId(input.projectId))
            throw new Error('PROJECT_NOT_FOUND');
        const project = await Project.findOne({
            _id: input.projectId,
            organizationId: actor.organizationId,
        });
        if (!project)
            throw new Error('PROJECT_NOT_FOUND');
        if (input.contractorId) {
            if (!mongoose.isValidObjectId(input.contractorId))
                throw new Error('CONTRACTOR_NOT_FOUND');
            const contractor = await Contractor.findOne({
                _id: input.contractorId,
                organizationId: actor.organizationId,
                assignedProjects: project.id,
            });
            if (!contractor)
                throw new Error('CONTRACTOR_NOT_FOUND');
        }
        if (input.materialId) {
            if (!mongoose.isValidObjectId(input.materialId))
                throw new Error('MATERIAL_NOT_FOUND');
            const material = await Material.findOne({
                _id: input.materialId,
                organizationId: actor.organizationId,
            });
            if (!material)
                throw new Error('MATERIAL_NOT_FOUND');
        }
        try {
            return await Expense.create({
                organizationId: actor.organizationId,
                projectId: project.id,
                description: input.description,
                type: input.type,
                amount: input.amount,
                expenseDate: new Date(input.expenseDate),
                contractorId: input.contractorId || undefined,
                materialId: input.materialId || undefined,
                idempotencyKey: input.idempotencyKey,
            });
        }
        catch (error) {
            if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
                throw new Error('DUPLICATE_EXPENSE', { cause: error });
            }
            throw error;
        }
    }
    async getBudgetSummary(actor) {
        const filter = scope(actor);
        const [projects, expenseRows] = await Promise.all([
            Project.find(filter).select('name budget status'),
            Expense.find(filter).select('projectId amount type'),
        ]);
        const totals = new Map();
        for (const expense of expenseRows) {
            const projectId = expense.projectId.toString();
            totals.set(projectId, (totals.get(projectId) ?? 0) + expense.amount);
        }
        const projectUtilization = projects.map((project) => {
            const actual = totals.get(project.id) ?? 0;
            const budget = project.budget;
            const utilization = budget > 0 ? Math.round((actual / budget) * 100) : 0;
            return {
                projectId: project.id,
                name: project.name,
                status: project.status,
                estimatedBudget: budget,
                actualExpenses: actual,
                utilization,
                isOverBudget: actual > budget,
                remaining: budget - actual,
            };
        });
        const estimatedBudget = projectUtilization.reduce((sum, project) => sum + project.estimatedBudget, 0);
        const actualExpenses = projectUtilization.reduce((sum, project) => sum + project.actualExpenses, 0);
        return {
            estimatedBudget,
            actualExpenses,
            utilization: estimatedBudget > 0
                ? Math.round((actualExpenses / estimatedBudget) * 100)
                : 0,
            overBudgetCount: projectUtilization.filter((project) => project.isOverBudget).length,
            projects: projectUtilization,
        };
    }
}
export const expenseService = new ExpenseService();
