import { api } from '../../../shared/api/client'
import type { ContractorRecord } from '../../../shared/types'

export async function listContractors(search = '') {
  const response = await api.get<{ contractors: ContractorRecord[] }>(`/contractors${search ? `?search=${encodeURIComponent(search)}&limit=20&page=1` : ''}`)
  return response.data.contractors
}
