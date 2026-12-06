import { api } from '../../../shared/api/client'
import type { NotificationRecord, ActivityRecord } from '../../../shared/types'

export async function listNotifications() {
  const response = await api.get<{ notifications: NotificationRecord[] }>('/notifications')
  return response.data.notifications
}

export async function listActivity() {
  const response = await api.get<{ activity: ActivityRecord[] }>('/notifications/activity')
  return response.data.activity
}
