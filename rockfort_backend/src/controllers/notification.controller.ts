import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { notificationService } from '../dbc/notification.dbc.js'

// @desc List notifications for the signed-in user
// @route GET /api/notifications
// @access Private
export async function getNotifications(req: AuthRequest, res: Response) {
  try {
    const notifications = await notificationService.listNotifications(req.user)
    return res.status(200).json({ notifications })
  } catch {
    return res.status(401).json({ message: 'Authentication required' })
  }
}

// @desc Mark one notification as read
// @route PATCH /api/notifications/:id/read
// @access Private
export async function readNotification(req: AuthRequest, res: Response) {
  try {
    const notificationId =
      typeof req.params.id === 'string' ? req.params.id : ''
    const notification = await notificationService.markNotificationRead(req.user, notificationId)
    return res.status(200).json({ notification })
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Notification not found' })
    }
    return res.status(401).json({ message: 'Authentication required' })
  }
}

// @desc Mark all notifications as read
// @route PATCH /api/notifications/read-all
// @access Private
export async function readAllNotifications(req: AuthRequest, res: Response) {
  await notificationService.markAllNotificationsRead(req.user)
  return res.status(200).json({ updated: true })
}

// @desc List recent organization activity
// @route GET /api/notifications/activity
// @access Private
export async function getActivity(req: AuthRequest, res: Response) {
  const activity = await notificationService.listActivity(req.user)
  return res.status(200).json({ activity })
}
