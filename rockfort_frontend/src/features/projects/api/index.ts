import { api } from '../../../shared/api/client'
import type { ProjectRecord } from '../../../shared/types'

export async function listProjects(search = '') {
  const response = await api.get<{ projects: ProjectRecord[] }>(`/projects${search ? `?search=${encodeURIComponent(search)}&limit=20&page=1` : ''}`)
  return response.data.projects
}

export async function createProject(input: Record<string, unknown>) {
  const response = await api.post<{ project: ProjectRecord }>('/projects', input)
  return response.data.project
}
