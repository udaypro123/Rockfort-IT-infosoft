import { api } from '../../../shared/api/client'
import type { CurrentUser } from '../../../shared/types'

export async function login(email: string, password: string) {
  const response = await api.post<{ token: string; user: CurrentUser }>('/auth/login', { email, password })
  return response.data
}

export async function register(input: {
  organizationName: string
  name: string
  email: string
  password: string
}) {
  const response = await api.post<{ token: string; user: CurrentUser }>('/auth/register', input)
  return response.data
}

export async function requestPasswordReset(email: string) {
  const response = await api.post<{ message: string; demoOtp?: string }>('/auth/forgot-password', { email })
  return response.data
}

export async function resetPassword(email: string, otp: string, password: string) {
  const response = await api.post<{ message: string }>('/auth/reset-password', { email, otp, password })
  return response.data
}
