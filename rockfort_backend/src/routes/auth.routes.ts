import { Router } from 'express'
import {
  addUser,
  forgotPassword,
  getUsers,
  loginController,
  me,
  register,
  resetPassword,
} from '../controllers/auth.controller.js'
import { authenticate, requireRoles } from '../middleware/auth.middleware.js'

export const authRouter = Router()

authRouter.post('/register', register)
authRouter.post('/login', loginController)
authRouter.post('/forgot-password', forgotPassword)
authRouter.post('/reset-password', resetPassword)
authRouter.get('/me', authenticate, me)
authRouter.get(
  '/users',
  authenticate,
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN'),
  getUsers,
)
authRouter.post(
  '/users',
  authenticate,
  requireRoles('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'SUB_ORGANIZATION_ADMIN'),
  addUser,
)
