import { Router } from 'express'
import {
  addExpense,
  getBudget,
  getExpenses,
} from '../controllers/expense.controller.js'
import { authenticate, requireRoles } from '../middleware/auth.middleware.js'

export const expenseRouter = Router()

expenseRouter.use(authenticate)
expenseRouter.get('/', getExpenses)
expenseRouter.get('/budget', getBudget)
expenseRouter.post(
  '/',
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN', 'PROJECT_MANAGER'),
  addExpense,
)
