import { api } from '../../../shared/api/client'
import type { MaterialRecord, MaterialRequestRecord } from '../../../shared/types'

export async function listMaterials(search = '') {
  const response = await api.get<{ materials: MaterialRecord[] }>(`/inventory/materials${search ? `?search=${encodeURIComponent(search)}&limit=20&page=1` : ''}`)
  return response.data.materials
}

export async function listMaterialRequests() {
  const response = await api.get<{ requests: MaterialRequestRecord[] }>('/inventory/requests')
  return response.data.requests
}
