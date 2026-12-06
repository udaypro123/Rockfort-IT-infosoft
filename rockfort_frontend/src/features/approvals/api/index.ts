import { api } from '../../../shared/api/client'

export async function reviewMaterialRequest(requestId: string, decision: 'APPROVED' | 'REJECTED', comment = '') {
  await api.patch(`/inventory/requests/${requestId}/review`, { decision, comment })
}
