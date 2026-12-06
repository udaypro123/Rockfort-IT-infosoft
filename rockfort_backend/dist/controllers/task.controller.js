import { TASK_PRIORITIES, TASK_STATUSES } from '../models/task.model.js';
import { taskService } from '../dbc/task.dbc.js';
import { isOneOf, isOptionalString, isRecord, isString, isStringArray } from '../utils/validation.js';
function getTaskInput(body) {
    if (!isRecord(body))
        return null;
    const { projectId, title, description, priority, deadline, assignees, dependencies, status, attachments, } = body;
    if (!isString(projectId, 1)
        || !isString(title, 2, 160)
        || !isOptionalString(description, 5000)
        || (priority !== undefined && !isOneOf(priority, TASK_PRIORITIES))
        || !isOptionalString(deadline)
        || (assignees !== undefined && !isStringArray(assignees))
        || (dependencies !== undefined && !isStringArray(dependencies))
        || (status !== undefined && !isOneOf(status, TASK_STATUSES))
        || (attachments !== undefined && !isStringArray(attachments))) {
        return null;
    }
    return {
        projectId: projectId.trim(),
        title: title.trim(),
        description: description?.trim(),
        priority,
        deadline: deadline?.trim(),
        assignees,
        dependencies,
        status,
        attachments,
    };
}
function getStatusInput(body) {
    if (!isRecord(body) || !isOneOf(body.status, TASK_STATUSES))
        return null;
    return body.status;
}
function getCommentInput(body) {
    if (!isRecord(body) || !isString(body.text, 1, 2000))
        return null;
    return body.text.trim();
}
// @desc List tasks for a project
// @route GET /api/tasks
// @access Private
export async function getTasks(req, res) {
    try {
        const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        const priority = typeof req.query.priority === 'string' ? req.query.priority : undefined;
        const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined;
        const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 20;
        const result = await taskService.listTasks(req.user, projectId, {
            search,
            status,
            priority,
            sortBy,
            sortOrder,
            page,
            limit,
        });
        return res.status(200).json(result);
    }
    catch (error) {
        if (error instanceof Error && error.message === 'PROJECT_NOT_FOUND') {
            return res.status(404).json({ message: 'Project not found' });
        }
        return res.status(500).json({ message: 'Could not load tasks' });
    }
}
// @desc Create a project task
// @route POST /api/tasks
// @access Private - Admin, Project Manager, or Site Engineer
export async function addTask(req, res) {
    const input = getTaskInput(req.body);
    if (!input)
        return res.status(400).json({ message: 'Invalid task data' });
    try {
        const task = await taskService.createTask(req.user, input);
        return res.status(201).json({ task });
    }
    catch (error) {
        if (error instanceof Error) {
            if (error.message === 'PROJECT_NOT_FOUND')
                return res.status(404).json({ message: 'Project not found' });
            if (error.message === 'ASSIGNEE_OUTSIDE_ORGANIZATION')
                return res.status(400).json({ message: 'Assignee belongs to another organization' });
            if (error.message === 'DEPENDENCY_OUTSIDE_PROJECT')
                return res.status(400).json({ message: 'Dependency must belong to the same project' });
            if (error.message === 'DEPENDENCIES_NOT_COMPLETE')
                return res.status(409).json({ message: 'Complete prerequisite tasks before completing this task' });
        }
        return res.status(500).json({ message: 'Could not create task' });
    }
}
// @desc Change a task status
// @route PATCH /api/tasks/:id/status
// @access Private
export async function changeTaskStatus(req, res) {
    const status = getStatusInput(req.body);
    if (!status)
        return res.status(400).json({ message: 'Invalid task status' });
    const expectedUpdatedAt = isRecord(req.body) && typeof req.body.expectedUpdatedAt === 'string'
        ? req.body.expectedUpdatedAt
        : undefined;
    try {
        const taskId = typeof req.params.id === 'string' ? req.params.id : '';
        const task = await taskService.updateTaskStatus(req.user, taskId, status, expectedUpdatedAt);
        return res.status(200).json({ task });
    }
    catch (error) {
        if (error instanceof Error) {
            if (error.message === 'NOT_FOUND')
                return res.status(404).json({ message: 'Task not found' });
            if (error.message === 'FORBIDDEN_TASK')
                return res.status(403).json({ message: 'Task is not assigned to this user' });
            if (error.message === 'DEPENDENCIES_NOT_COMPLETE')
                return res.status(409).json({ message: 'Complete prerequisite tasks before completing this task' });
            if (error.message === 'TASK_CONFLICT')
                return res.status(409).json({ message: 'Task changed since it was loaded; refresh and retry' });
        }
        return res.status(500).json({ message: 'Could not update task' });
    }
}
// @desc Add a comment to a task
// @route POST /api/tasks/:id/comments
// @access Private
export async function commentOnTask(req, res) {
    const text = getCommentInput(req.body);
    if (!text)
        return res.status(400).json({ message: 'Comment text is required' });
    try {
        const taskId = typeof req.params.id === 'string' ? req.params.id : '';
        const task = await taskService.addTaskComment(req.user, taskId, text);
        return res.status(201).json({ task });
    }
    catch (error) {
        if (error instanceof Error && error.message === 'NOT_FOUND') {
            return res.status(404).json({ message: 'Task not found' });
        }
        if (error instanceof Error && error.message === 'FORBIDDEN_TASK') {
            return res.status(403).json({ message: 'Task is not assigned to this user' });
        }
        return res.status(500).json({ message: 'Could not add comment' });
    }
}
