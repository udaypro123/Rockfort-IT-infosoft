import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { authService } from '../dbc/auth.dbc.js'
import { USER_ROLES, type UserRole } from '../models/user.model.js'
import { isEmail, isOneOf, isOptionalString, isRecord, isString } from '../utils/validation.js'

type RegistrationInput = {
  organizationName: string
  name: string
  email: string
  password: string
}

type CreateUserInput = {
  name: string
  email: string
  password: string
  role: UserRole
  organizationId?: string
}

function getRegistrationInput(body: unknown): RegistrationInput | null {
  if (!isRecord(body)) return null
  const { organizationName, name, email, password } = body
  if (
    !isString(organizationName, 2, 120)
    || !isString(name, 2, 120)
    || !isEmail(email)
    || typeof password !== 'string'
    || password.length < 8
    || password.length > 72
  ) {
    return null
  }

  return {
    organizationName: organizationName.trim(),
    name: name.trim(),
    email,
    password,
  }
}

function getLoginInput(body: unknown): { email: string; password: string } | null {
  if (!isRecord(body)) return null
  const { email, password } = body
  if (
    !isEmail(email)
    || typeof password !== 'string'
    || password.length < 1
    || password.length > 72
  ) {
    return null
  }
  return { email, password }
}

function getForgotPasswordInput(body: unknown): { email: string } | null {
  if (!isRecord(body) || !isEmail(body.email)) return null
  return { email: body.email }
}

function getResetPasswordInput(
  body: unknown,
): { email: string; otp: string; password: string } | null {
  if (!isRecord(body)) return null
  const { email, otp, password } = body
  if (
    !isEmail(email)
    || typeof otp !== 'string'
    || !/^\d{6}$/.test(otp)
    || typeof password !== 'string'
    || password.length < 8
    || password.length > 72
  ) {
    return null
  }
  return { email, otp, password }
}

function getCreateUserInput(body: unknown): CreateUserInput | null {
  if (!isRecord(body)) return null
  const { name, email, password, role, organizationId } = body
  if (
    !isString(name, 2, 120)
    || !isEmail(email)
    || typeof password !== 'string'
    || password.length < 8
    || password.length > 72
    || !isOneOf(role, USER_ROLES)
    || !isOptionalString(organizationId)
  ) {
    return null
  }

  return {
    name: name.trim(),
    email,
    password,
    role,
    organizationId,
  }
}

// @desc Register an organization and its first admin
// @route POST /api/auth/register
// @access Public
export async function register(req: AuthRequest, res: Response) {
  const input = getRegistrationInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid registration data' })

  try {
    const result = await authService.registerOrganization(input)
    return res.status(201).json(result)
  } catch (error) {
    if (error instanceof Error && error.message === 'EMAIL_IN_USE') {
      return res.status(409).json({ message: 'Email is already in use' })
    }

    if (error instanceof Error && error.message.includes('E11000')) {
      return res.status(409).json({ message: 'Organization or email already exists' })
    }

    return res.status(500).json({ message: 'Registration failed' })
  }
}

// @desc Sign in with an email and password
// @route POST /api/auth/login
// @access Public
export async function loginController(req: AuthRequest, res: Response) {
  const input = getLoginInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid login data' })

  try {
    return res.status(200).json(await authService.login(input.email, input.password))
  } catch (error) {
    if (error instanceof Error && error.message === 'INVALID_CREDENTIALS') {
      return res.status(401).json({ message: 'Invalid email or password' })
    }
    return res.status(500).json({ message: 'Login failed' })
  }
}

// @desc Generate a development verification code for password reset
// @route POST /api/auth/forgot-password
// @access Public
export async function forgotPassword(req: AuthRequest, res: Response) {
  const input = getForgotPasswordInput(req.body)
  if (!input) return res.status(400).json({ message: 'A valid email is required' })

  try {
    const result = await authService.requestPasswordReset(input.email)
    return res.status(200).json(result)
  } catch (error) {
    if (error instanceof Error && error.message === 'PASSWORD_RESET_EMAIL_NOT_CONFIGURED') {
      return res.status(503).json({ message: 'Password reset is not configured in production' })
    }
    return res.status(500).json({ message: 'Could not start password reset' })
  }
}

// @desc Verify a password reset code and set a new password
// @route POST /api/auth/reset-password
// @access Public
export async function resetPassword(req: AuthRequest, res: Response) {
  const input = getResetPasswordInput(req.body)
  if (!input) {
    return res.status(400).json({ message: 'Email, six-digit code and a valid password are required' })
  }

  try {
    const result = await authService.resetPasswordWithOtp(
      input.email,
      input.otp,
      input.password,
    )
    return res.status(200).json(result)
  } catch (error) {
    if (error instanceof Error && error.message === 'INVALID_OR_EXPIRED_OTP') {
      return res.status(400).json({ message: 'Verification code is invalid or expired' })
    }
    return res.status(500).json({ message: 'Could not reset password' })
  }
}

// @desc Get the signed-in user and organization
// @route GET /api/auth/me
// @access Private
export async function me(req: AuthRequest, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' })
  }

  try {
    const user = await authService.getCurrentUser(req.user)
    return res.status(200).json({ user })
  } catch {
    return res.status(500).json({ message: 'Could not load user profile' })
  }
}

// @desc List users in the current organization
// @route GET /api/auth/users
// @access Private - Super Admin or Organization Admin
export async function getUsers(req: AuthRequest, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' })
  }

  try {
    return res.status(200).json({ users: await authService.listUsers(req.user) })
  } catch {
    return res.status(500).json({ message: 'Could not load users' })
  }
}

// @desc Create a user in an organization
// @route POST /api/auth/users
// @access Private - Super Admin or Organization Admin
export async function addUser(req: AuthRequest, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' })
  }

  const input = getCreateUserInput(req.body)
  if (!input) return res.status(400).json({ message: 'Invalid user data' })

  try {
    const user = await authService.createUser(req.user, input)
    return res.status(201).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId?.toString() ?? null,
      },
    })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'EMAIL_IN_USE') {
        return res.status(409).json({ message: 'Email is already in use' })
      }

      if (error.message === 'FORBIDDEN_ROLE') {
        return res.status(403).json({
          message: 'Only Super Admin can create Super Admin users',
        })
      }

      if (error.message === 'FORBIDDEN_DELEGATED_ROLE') {
        return res.status(403).json({
          message: 'Only an Organization Admin can assign Sub Organization Admin role',
        })
      }

      if (error.message === 'ORGANIZATION_ADMIN_ROLE_RESERVED') {
        return res.status(400).json({
          message: 'Organization Admin accounts are created through organization signup',
        })
      }

      if (error.message === 'ORGANIZATION_REQUIRED') {
        return res.status(400).json({ message: 'Organization is required' })
      }
    }

    return res.status(500).json({ message: 'Could not create user' })
  }
}
