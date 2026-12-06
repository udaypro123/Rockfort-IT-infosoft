import { Router } from 'express'
import {
  addContractor,
  addInvoice,
  addProgress,
  getContractors,
  reviewContractorInvoice,
} from '../controllers/contractor.controller.js'
import { authenticate, requireRoles } from '../middleware/auth.middleware.js'

export const contractorRouter = Router()

contractorRouter.use(authenticate)
contractorRouter.get('/', getContractors)
contractorRouter.post(
  '/',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  addContractor,
)
contractorRouter.post('/progress', requireRoles('CONTRACTOR'), addProgress)
contractorRouter.post('/invoices', requireRoles('CONTRACTOR'), addInvoice)
contractorRouter.patch(
  '/invoices/:invoiceId/review',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  reviewContractorInvoice,
)
