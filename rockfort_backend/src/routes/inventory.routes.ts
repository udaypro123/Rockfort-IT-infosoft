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
import { validateBody } from '../middleware/validate.middleware.js'
import { z } from 'zod'

const materialRequestSchema = z.object({
  projectId: z.string().regex(/^[a-f\d]{24}$/i),
  materialId: z.string().regex(/^[a-f\d]{24}$/i),
  quantity: z.number().positive(),
  idempotencyKey: z.string().trim().min(8).max(120),
})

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
  validateBody(materialRequestSchema),
  requestInventory,
)
inventoryRouter.patch(
  '/requests/:id/review',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  reviewRequest,
)
