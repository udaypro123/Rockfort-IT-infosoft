import { Router } from 'express'
import type { Response } from 'express'
import { authenticate, requireRoles, type AuthRequest } from '../middleware/auth.middleware.js'
import { Organization } from '../models/organization.model.js'

export const organizationRouter = Router()

organizationRouter.use(authenticate)

organizationRouter.get(
  '/',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN'),
  async (req: AuthRequest, res: Response) => {
    const filter = req.user?.role === 'SUPER_ADMIN'
      ? {}
      : { _id: req.user?.organizationId }
    const organizations = await Organization.find(filter).sort({ name: 1 })
    return res.status(200).json({ organizations })
  },
)

organizationRouter.patch(
  '/:id',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN'),
  async (req: AuthRequest, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id : ''
    if (
      req.user?.role !== 'SUPER_ADMIN'
      && req.user?.organizationId !== id
    ) {
      return res.status(403).json({ message: 'Organization outside your access scope' })
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    if (name.length < 2 || name.length > 160) {
      return res.status(400).json({ message: 'Organization name is required' })
    }
    const organization = await Organization.findByIdAndUpdate(
      id,
      { $set: { name } },
      { new: true, runValidators: true },
    )
    if (!organization) return res.status(404).json({ message: 'Organization not found' })
    return res.status(200).json({ organization })
  },
)
