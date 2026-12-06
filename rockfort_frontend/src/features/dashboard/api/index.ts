import { api } from '../../../shared/api/client'
import type { DashboardData } from '../../../shared/types'

export async function getDashboard(projectId?: string) {
  const response = await api.get<DashboardData>(`/dashboard${projectId ? `?projectId=${projectId}` : ''}`)
  return response.data
}
