import { useState } from 'react'
import { login, register } from '../api'

export function useAuth() {
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function authenticate(input: { email: string; password: string }) {
    setIsSubmitting(true)
    try {
      return await login(input.email, input.password)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function createOrganization(input: {
    organizationName: string
    name: string
    email: string
    password: string
  }) {
    setIsSubmitting(true)
    try {
      return await register(input)
    } finally {
      setIsSubmitting(false)
    }
  }

  return { authenticate, createOrganization, isSubmitting }
}
