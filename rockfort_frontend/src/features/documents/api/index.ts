import { api } from '../../../shared/api/client'
import type { DocumentRecord } from '../../../shared/types'

export async function listDocuments(projectId: string) {
  const response = await api.get<{ documents: DocumentRecord[] }>(`/documents?projectId=${projectId}`)
  return response.data.documents
}

export async function uploadDocument(formData: FormData) {
  await api.post('/documents', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
}
