import { Router } from 'express'
import {
  addProject,
  getProjectById,
  getProjects,
  reviewProjectMilestone,
  updateProject,
  deleteProject,
} from '../controllers/project.controller.js'
import { authenticate, requireRoles } from '../middleware/auth.middleware.js'

export const projectRouter = Router()

projectRouter.use(authenticate)
projectRouter.get('/', getProjects)
projectRouter.get('/:id', getProjectById)
projectRouter.post(
  '/',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  addProject,
)
projectRouter.patch(
  '/:id',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  updateProject,
)
projectRouter.delete(
  '/:id',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN'),
  deleteProject,
)
projectRouter.patch(
  '/:id/phases/:phaseId/milestones/:milestoneId/review',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  reviewProjectMilestone,
)
