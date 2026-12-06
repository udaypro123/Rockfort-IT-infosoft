import { Router } from 'express'
import {
  addMaterial,
  adjustMaterial,
  getMaterialRequests,
  getMaterials,
  requestInventory,
  reviewRequest,
} from '../controllers/inventory.controller.js'
import { authenticate, requireRoles } from '../middleware/auth.middleware.js'

export const inventoryRouter = Router()

inventoryRouter.use(authenticate)
inventoryRouter.get('/materials', getMaterials)
inventoryRouter.post(
  '/materials',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  addMaterial,
)
inventoryRouter.patch(
  '/materials/:id/adjust',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER', 'SITE_ENGINEER'),
  adjustMaterial,
)
inventoryRouter.get('/requests', getMaterialRequests)
inventoryRouter.post(
  '/requests',
  requireRoles('SITE_ENGINEER'),
  requestInventory,
)
inventoryRouter.patch(
  '/requests/:id/review',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  reviewRequest,
)
