import { Router } from 'express'
import {
  addTask,
  changeTaskStatus,
  commentOnTask,
  getTasks,
} from '../controllers/task.controller.js'
import { authenticate, requireRoles } from '../middleware/auth.middleware.js'

export const taskRouter = Router()

taskRouter.use(authenticate)
taskRouter.get('/', getTasks)
taskRouter.post(
  '/',
  requireRoles('ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER', 'SITE_ENGINEER'),
  addTask,
)
taskRouter.patch('/:id/status', changeTaskStatus)
taskRouter.post('/:id/comments', commentOnTask)
