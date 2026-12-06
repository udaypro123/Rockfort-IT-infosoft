import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { EXPENSE_TYPES } from '../models/expense.model.js'
import { expenseService } from '../dbc/expense.dbc.js'
import { isOneOf, isOptionalString, isRecord, isString, isNumber } from '../utils/validation.js'

type ExpenseInput = Parameters<typeof expenseService.createExpense>[1]

function getExpenseInput(body: unknown): ExpenseInput | null {
  if (!isRecord(body)) return null
  const {
    projectId,
    description,
    type,
    amount,
    expenseDate,
    contractorId,
    materialId,
    idempotencyKey,
  } = body
  if (
    !isString(projectId, 1)
    || !isString(description, 2, 500)
    || !isOneOf(type, EXPENSE_TYPES)
    || !isNumber(amount, Number.MIN_VALUE)
    || !isString(expenseDate, 1)
    || !isOptionalString(contractorId)
    || !isOptionalString(materialId)
    || !isString(idempotencyKey, 8, 120)
  ) {
    return null
  }

  return {
    projectId: projectId.trim(),
    description: description.trim(),
    type,
    amount,
    expenseDate: expenseDate.trim(),
    contractorId: contractorId?.trim(),
    materialId: materialId?.trim(),
    idempotencyKey: idempotencyKey.trim(),
  }
}

// @desc List expenses for a project or organization
// @route GET /api/expenses
// @access Private
export async function getExpenses(req: AuthRequest, res: Response) {
  try {
    const projectId =
      typeof req.query.projectId === 'string'
        ? req.query.projectId
        : undefined
    const expenses = await expenseService.listExpenses(req.user, projectId)
    return res.status(200).json({ expenses })
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_FOUND') {
      return res.status(400).json({ message: 'Invalid project id' })
    }
    return res.status(500).json({ message: 'Could not load expenses' })
  }
}

// @desc Record a project expense
// @route POST /api/expenses
// @access Private - Admin or Project Manager
export async function addExpense(req: AuthRequest, res: Response) {
  const input = getExpenseInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid expense data' })

  try {
    const expense = await expenseService.createExpense(req.user, input)
    return res.status(201).json({ expense })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'PROJECT_NOT_FOUND') {
        return res.status(404).json({ message: 'Project not found' })
      }
      if (error.message === 'CONTRACTOR_NOT_FOUND') {
        return res.status(400).json({ message: 'Contractor is not assigned to this project' })
      }
      if (error.message === 'MATERIAL_NOT_FOUND') {
        return res.status(400).json({ message: 'Material was not found in this organization' })
      }
      if (error.message === 'DUPLICATE_EXPENSE') {
        return res.status(409).json({ message: 'Duplicate expense' })
      }
    }
    return res.status(500).json({ message: 'Could not create expense' })
  }
}

// @desc Get project budget and expense totals
// @route GET /api/expenses/budget
// @access Private
export async function getBudget(req: AuthRequest, res: Response) {
  const budget = await expenseService.getBudgetSummary(req.user)
  return res.status(200).json({ budget })
}
