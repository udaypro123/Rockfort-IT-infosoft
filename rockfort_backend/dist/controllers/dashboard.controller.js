import { dashboardService } from '../dbc/dashboard.dbc.js';
// @desc Get organization dashboard metrics
// @route GET /api/dashboard
// @access Private
export async function getDashboard(req, res) {
    const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
    const dashboard = await dashboardService.getDashboard(req.user, projectId);
    return res.status(200).json(dashboard);
}
