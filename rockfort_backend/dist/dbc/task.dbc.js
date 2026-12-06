import mongoose from 'mongoose';
import { Project } from '../models/project.model.js';
import { Task } from '../models/task.model.js';
import { User } from '../models/user.model.js';
import { notificationService } from './notification.dbc.js';
import { socketService } from './socket.dbc.js';
import { projectIdsContain, visibleProjectIds } from './project-access.dbc.js';
function scope(actor) {
    if (!actor)
        throw new Error('UNAUTHORIZED');
    return actor.role === 'SUPER_ADMIN'
        ? {}
        : { organizationId: actor.organizationId };
}
async function requireProject(actor, projectId) {
    const project = await Project.findOne({
        _id: projectId,
        ...scope(actor),
    });
    if (!project)
        throw new Error('PROJECT_NOT_FOUND');
    return project;
}
export class TaskService {
    async listTasks(actor, projectId, options = {}) {
        const filter = scope(actor);
        const projectIds = await visibleProjectIds(actor);
        if (projectIds !== null)
            filter.projectId = { $in: projectIds };
        if (actor?.role === 'CONTRACTOR' || actor?.role === 'SITE_ENGINEER') {
            filter.assignees = actor.id;
        }
        if (projectId) {
            await requireProject(actor, projectId);
            if (!projectIdsContain(projectIds, projectId)) {
                throw new Error('PROJECT_NOT_FOUND');
            }
            filter.projectId = projectId;
        }
        if (options.status)
            filter.status = options.status;
        if (options.priority)
            filter.priority = options.priority;
        if (options.search) {
            filter.$or = [
                { title: { $regex: options.search, $options: 'i' } },
                { description: { $regex: options.search, $options: 'i' } },
            ];
        }
        const page = Math.max(1, options.page ?? 1);
        const limit = Math.min(100, Math.max(1, options.limit ?? 20));
        const sortField = options.sortBy === 'title' ||
            options.sortBy === 'deadline' ||
            options.sortBy === 'priority'
            ? options.sortBy
            : 'createdAt';
        const sort = { [sortField]: options.sortOrder === 'asc' ? 1 : -1 };
        const [tasks, total] = await Promise.all([
            Task.find(filter)
                .populate('assignees', 'name email role')
                .populate('dependencies', 'title status')
                .sort(sort)
                .skip((page - 1) * limit)
                .limit(limit),
            Task.countDocuments(filter),
        ]);
        return {
            tasks,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        };
    }
    async createTask(actor, input) {
        const project = await requireProject(actor, input.projectId);
        if (!projectIdsContain(await visibleProjectIds(actor), input.projectId)) {
            throw new Error('PROJECT_NOT_FOUND');
        }
        if (!actor?.organizationId)
            throw new Error('ORGANIZATION_REQUIRED');
        const assignees = input.assignees ?? [];
        if (assignees.length) {
            const valid = await User.countDocuments({
                _id: { $in: assignees },
                organizationId: project.organizationId,
            });
            if (valid !== assignees.length)
                throw new Error('ASSIGNEE_OUTSIDE_ORGANIZATION');
        }
        const dependencies = input.dependencies ?? [];
        if (dependencies.includes(input.projectId))
            throw new Error('INVALID_DEPENDENCY');
        if (dependencies.length) {
            const valid = await Task.countDocuments({
                _id: { $in: dependencies },
                organizationId: project.organizationId,
                projectId: project.id,
            });
            if (valid !== dependencies.length)
                throw new Error('DEPENDENCY_OUTSIDE_PROJECT');
        }
        if (input.status === 'DONE' && dependencies.length) {
            const incomplete = await Task.countDocuments({
                _id: { $in: dependencies },
                status: { $ne: 'DONE' },
            });
            if (incomplete)
                throw new Error('DEPENDENCIES_NOT_COMPLETE');
        }
        const created = await Task.create({
            organizationId: project.organizationId,
            projectId: project.id,
            title: input.title,
            description: input.description ?? '',
            priority: input.priority ?? 'MEDIUM',
            deadline: input.deadline ? new Date(input.deadline) : undefined,
            assignees,
            dependencies,
            status: input.status ?? 'TODO',
            attachments: input.attachments ?? [],
        });
        socketService.emitToProject(project.id.toString(), 'task.created', {
            taskId: created.id,
            projectId: project.id,
        });
        await notificationService.createActivity(actor?.id ?? '', project.organizationId.toString(), 'TASK_CREATED', 'Task', created.id, { projectId: project.id, title: created.title });
        for (const assigneeId of assignees) {
            await notificationService.createNotification({
                organizationId: project.organizationId.toString(),
                recipientId: assigneeId,
                type: 'ASSIGNMENT',
                title: 'New task assignment',
                message: `You were assigned to ${created.title}`,
                resourceType: 'Task',
                resourceId: created.id,
            });
        }
        if (created.deadline) {
            for (const assigneeId of assignees) {
                await notificationService.createNotification({
                    organizationId: project.organizationId.toString(),
                    recipientId: assigneeId,
                    type: 'DEADLINE',
                    title: 'Task deadline set',
                    message: `${created.title} is due ${created.deadline.toISOString().slice(0, 10)}`,
                    resourceType: 'Task',
                    resourceId: created.id,
                });
            }
        }
        return created;
    }
    async updateTaskStatus(actor, taskId, status, expectedUpdatedAt) {
        if (!mongoose.isValidObjectId(taskId))
            throw new Error('NOT_FOUND');
        const task = await Task.findOne({ _id: taskId, ...scope(actor) });
        if (!task)
            throw new Error('NOT_FOUND');
        if (!projectIdsContain(await visibleProjectIds(actor), task.projectId.toString())) {
            throw new Error('NOT_FOUND');
        }
        if (expectedUpdatedAt) {
            const expected = new Date(expectedUpdatedAt);
            if (Number.isNaN(expected.getTime())
                || task.updatedAt?.getTime() !== expected.getTime()) {
                throw new Error('TASK_CONFLICT');
            }
        }
        if (actor?.role === 'CONTRACTOR' || actor?.role === 'SITE_ENGINEER') {
            const isAssignee = task.assignees.some((id) => id.toString() === actor.id);
            if (!isAssignee)
                throw new Error('FORBIDDEN_TASK');
        }
        if (status === 'DONE' && task.dependencies.length) {
            const incomplete = await Task.countDocuments({
                _id: { $in: task.dependencies },
                status: { $ne: 'DONE' },
            });
            if (incomplete)
                throw new Error('DEPENDENCIES_NOT_COMPLETE');
        }
        task.status = status;
        await task.save();
        socketService.emitToProject(task.projectId.toString(), 'task.status.changed', {
            taskId: task.id,
            status,
        });
        await notificationService.createActivity(actor?.id ?? '', task.organizationId.toString(), 'TASK_STATUS_CHANGED', 'Task', task.id, { status });
        for (const assigneeId of task.assignees) {
            await notificationService.createNotification({
                organizationId: task.organizationId.toString(),
                recipientId: assigneeId.toString(),
                type: 'PROJECT_UPDATE',
                title: 'Task status updated',
                message: `${task.title} moved to ${status.replace('_', ' ')}`,
                resourceType: 'Task',
                resourceId: task.id,
            });
        }
        return task;
    }
    async addTaskComment(actor, taskId, text) {
        if (!mongoose.isValidObjectId(taskId))
            throw new Error('NOT_FOUND');
        const task = await Task.findOne({ _id: taskId, ...scope(actor) });
        if (!task)
            throw new Error('NOT_FOUND');
        if (!projectIdsContain(await visibleProjectIds(actor), task.projectId.toString())) {
            throw new Error('NOT_FOUND');
        }
        if (actor?.role === 'CONTRACTOR' || actor?.role === 'SITE_ENGINEER') {
            const isAssignee = task.assignees.some((id) => id.toString() === actor.id);
            if (!isAssignee)
                throw new Error('FORBIDDEN_TASK');
        }
        task.comments.push({
            userId: new mongoose.Types.ObjectId(actor?.id),
            text,
        });
        await task.save();
        socketService.emitToProject(task.projectId.toString(), 'task.comment.added', {
            taskId: task.id,
        });
        await notificationService.createActivity(actor?.id ?? '', task.organizationId.toString(), 'TASK_COMMENT_ADDED', 'Task', task.id);
        return task;
    }
}
export const taskService = new TaskService();
