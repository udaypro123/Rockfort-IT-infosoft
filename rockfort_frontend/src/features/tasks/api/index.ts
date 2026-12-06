import { api } from '../../../shared/api/client'
import type { TaskRecord } from '../../../shared/types'

export async function listTasks(projectId?: string, search = '') {
  const params = new URLSearchParams()
  if (projectId) params.set('projectId', projectId)
  if (search) params.set('search', search)
  const response = await api.get<{ tasks: TaskRecord[] }>(`/tasks${params.size ? `?${params}` : ''}`)
  return response.data.tasks
}

export async function updateTaskStatus(taskId: string, status: TaskRecord['status'], expectedUpdatedAt?: string) {
  const response = await api.patch<{ task: TaskRecord }>(`/tasks/${taskId}/status`, { status, expectedUpdatedAt })
  return response.data.task
}
