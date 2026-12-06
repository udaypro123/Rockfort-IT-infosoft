import { api } from '../../../shared/api/client'
import type { BudgetRecord } from '../../../shared/types'

export async function getBudget() {
  const response = await api.get<{ budget: BudgetRecord }>('/expenses/budget')
  return response.data.budget
}

export async function createExpense(input: Record<string, unknown>) {
  await api.post('/expenses', input)
}
