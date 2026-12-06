import { api } from '../../../../shared/api/client'
import type { CurrentUser } from '../../../../shared/types'

export async function getCurrentUser() {
  const response = await api.get<{ user: CurrentUser }>('/auth/me')
  return response.data.user
}
