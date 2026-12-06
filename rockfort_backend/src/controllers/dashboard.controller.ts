import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { dashboardService } from '../dbc/dashboard.dbc.js'

// @desc Get organization dashboard metrics
// @route GET /api/dashboard
// @access Private
export async function getDashboard(req: AuthRequest, res: Response) {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined
  const dashboard = await dashboardService.getDashboard(req.user, projectId)
  return res.status(200).json(dashboard)
}
