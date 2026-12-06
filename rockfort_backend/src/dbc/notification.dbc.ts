import mongoose from 'mongoose'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { ActivityLog } from '../models/activity-log.model.js'
import { Notification } from '../models/notification.model.js'
import { socketService } from './socket.dbc.js'

export class NotificationService {
  async createActivity(
    actorId: string,
    organizationId: string,
    action: string,
    resourceType: string,
    resourceId: string,
    details: Record<string, unknown> = {},
  ) {
    if (!mongoose.isValidObjectId(resourceId)) return
    const log = await ActivityLog.create({
      organizationId,
      actorId,
      action,
      resourceType,
      resourceId,
      details,
    })
    socketService.emitToOrganization(organizationId, 'activity.created', {
      id: log.id,
      action,
      resourceType,
      resourceId,
      createdAt: log.createdAt,
    })
    return log
  }

  async createNotification(input: {
    organizationId: string
    recipientId: string
    type: 'ASSIGNMENT' | 'DEADLINE' | 'APPROVAL' | 'PROJECT_UPDATE' | 'DOCUMENT' | 'COMMENT'
    title: string
    message: string
    resourceType: string
    resourceId: string
  }) {
    if (!mongoose.isValidObjectId(input.resourceId)) return
    const notification = await Notification.create(input)
    socketService.emitToUser(input.recipientId, 'notification.created', {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      resourceType: notification.resourceType,
      resourceId: notification.resourceId,
      createdAt: notification.createdAt,
    })
    return notification
  }

  async listNotifications(actor: AuthRequest['user']) {
    if (!actor) throw new Error('UNAUTHORIZED')
    const filter: Record<string, unknown> = { recipientId: actor.id }
    if (actor.role !== 'SUPER_ADMIN') {
      filter.organizationId = actor.organizationId
    }
    return Notification.find(filter).sort({ createdAt: -1 }).limit(100)
  }

  async markNotificationRead(
    actor: AuthRequest['user'],
    notificationId: string,
  ) {
    if (!actor) throw new Error('UNAUTHORIZED')
    if (!mongoose.isValidObjectId(notificationId)) throw new Error('NOT_FOUND')
    const filter: Record<string, unknown> = {
      _id: notificationId,
      recipientId: actor.id,
    }
    if (actor.role !== 'SUPER_ADMIN') {
      filter.organizationId = actor.organizationId
    }
    const notification = await Notification.findOneAndUpdate(
      filter,
      { $set: { readAt: new Date() } },
      { new: true },
    )
    if (!notification) throw new Error('NOT_FOUND')
    return notification
  }

  async markAllNotificationsRead(actor: AuthRequest['user']) {
    if (!actor) throw new Error('UNAUTHORIZED')
    const filter: Record<string, unknown> = {
      recipientId: actor.id,
      readAt: null,
    }
    if (actor.role !== 'SUPER_ADMIN') {
      filter.organizationId = actor.organizationId
    }
    await Notification.updateMany(filter, { $set: { readAt: new Date() } })
  }

  async listActivity(actor: AuthRequest['user']) {
    if (!actor) throw new Error('UNAUTHORIZED')
    const filter =
      actor.role === 'SUPER_ADMIN'
        ? {}
        : { organizationId: actor.organizationId }
    return ActivityLog.find(filter)
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(200)
  }
}

export const notificationService = new NotificationService()
