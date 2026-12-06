import bcrypt from 'bcryptjs'
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { env } from '../config/env.js'
import { Organization } from '../models/organization.model.js'
import { User, type UserRole } from '../models/user.model.js'

type TokenUser = {
  id: string
  role: UserRole
  organizationId: mongoose.Types.ObjectId | null
}

type UserActor = {
  role: UserRole
  organizationId: string | null
}

type CurrentUser = UserActor & {
  id: string
  name: string
  email: string
}

type RegisterOrganizationInput = {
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

function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

function hashResetOtp(email: string, otp: string) {
  return createHmac('sha256', env.JWT_SECRET)
    .update(`${normalizeEmail(email)}:${otp}`)
    .digest('hex')
}

function isResetOtpValid(email: string, otp: string, storedHash: string) {
  const expectedHash = Buffer.from(hashResetOtp(email, otp), 'hex')
  const actualHash = Buffer.from(storedHash, 'hex')
  return actualHash.length === expectedHash.length
    && timingSafeEqual(actualHash, expectedHash)
}

function createOrganizationSlug(name: string) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  return slug || `org-${Date.now()}`
}

function createToken(user: TokenUser) {
  return jwt.sign(
    {
      role: user.role,
      organizationId: user.organizationId?.toString() ?? null,
    },
    env.JWT_SECRET,
    {
      subject: user.id,
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    },
  )
}

function getOrganizationId(actor: UserActor, input: CreateUserInput) {
  if (actor.role === 'SUPER_ADMIN') {
    return input.organizationId
      ? new mongoose.Types.ObjectId(input.organizationId)
      : null
  }

  return actor.organizationId
    ? new mongoose.Types.ObjectId(actor.organizationId)
    : null
}

export class AuthService {
  async registerOrganization(input: RegisterOrganizationInput) {
    const email = normalizeEmail(input.email)
    const existingUser = await User.findOne({ email })
    if (existingUser) {
      throw new Error('EMAIL_IN_USE')
    }

    const organization = await Organization.create({
      name: input.organizationName.trim(),
      slug: createOrganizationSlug(input.organizationName),
    })

    const passwordHash = await bcrypt.hash(input.password, 12)
    const user = await User.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: 'ORGANIZATION_ADMIN',
      organizationId: organization.id,
    })

    return {
      token: createToken(user),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organizationId: organization.id,
        organizationName: organization.name,
      },
    }
  }

  async login(email: string, password: string) {
    const user = await User.findOne({ email: normalizeEmail(email) }).select('+passwordHash')
    if (!user) {
      throw new Error('INVALID_CREDENTIALS')
    }

    const passwordHash = user.get('passwordHash') as string
    const matches = await bcrypt.compare(password, passwordHash)
    if (!matches || !user.isActive) {
      throw new Error('INVALID_CREDENTIALS')
    }

    const organization = user.organizationId
      ? await Organization.findById(user.organizationId)
      : null

    return {
      token: createToken(user),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId?.toString() ?? null,
        organizationName: organization?.name ?? null,
      },
    }
  }

  async requestPasswordReset(email: string) {
    if (env.NODE_ENV === 'production') {
      throw new Error('PASSWORD_RESET_EMAIL_NOT_CONFIGURED')
    }

    const user = await User.findOne({ email: normalizeEmail(email) }).select(
      '+passwordResetOtpHash +passwordResetOtpExpiresAt',
    )
    if (!user) {
      return {
        message: 'If the account exists, a verification code has been generated.',
      }
    }

    const otp = String(randomInt(100000, 1000000))
    user.set('passwordResetOtpHash', hashResetOtp(email, otp))
    user.set('passwordResetOtpExpiresAt', new Date(Date.now() + 10 * 60 * 1000))
    await user.save()

    return {
      message: 'If the account exists, a verification code has been generated.',
      demoOtp: otp,
    }
  }

  async resetPasswordWithOtp(email: string, otp: string, password: string) {
    const user = await User.findOne({ email: normalizeEmail(email) }).select(
      '+passwordHash +passwordResetOtpHash +passwordResetOtpExpiresAt',
    )
    const otpHash = user?.get('passwordResetOtpHash') as string | undefined
    const otpExpiresAt = user?.get('passwordResetOtpExpiresAt') as Date | undefined

    if (
      !user
      || !otpHash
      || !otpExpiresAt
      || otpExpiresAt <= new Date()
      || !isResetOtpValid(email, otp, otpHash)
    ) {
      throw new Error('INVALID_OR_EXPIRED_OTP')
    }

    user.set('passwordHash', await bcrypt.hash(password, 12))
    user.set('passwordResetOtpHash', undefined)
    user.set('passwordResetOtpExpiresAt', undefined)
    await user.save()

    return { message: 'Password reset successfully' }
  }

  async listUsers(actor: UserActor) {
    const filter =
      actor.role === 'SUPER_ADMIN'
        ? {}
        : { organizationId: actor.organizationId }
    return User.find(filter)
      .populate('organizationId', 'name slug')
      .select('name email role organizationId isActive createdAt')
      .sort({ createdAt: -1 })
  }

  async getCurrentUser(user: CurrentUser) {
    const organization = user.organizationId
      ? await Organization.findById(user.organizationId)
      : null
    return {
      ...user,
      organizationName: organization?.name ?? null,
    }
  }

  async createUser(actor: UserActor, input: CreateUserInput) {
    if (input.role === 'ORGANIZATION_ADMIN') {
      throw new Error('ORGANIZATION_ADMIN_ROLE_RESERVED')
    }

    if (input.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      throw new Error('FORBIDDEN_ROLE')
    }

    if (
      input.role === 'SUB_ORGANIZATION_ADMIN'
      && !['SUPER_ADMIN', 'ORGANIZATION_ADMIN'].includes(actor.role)
    ) {
      throw new Error('FORBIDDEN_DELEGATED_ROLE')
    }

    // Organization-scoped admins can create users only inside their organization.
    const organizationId = getOrganizationId(actor, input)
    if (input.role !== 'SUPER_ADMIN' && !organizationId) {
      throw new Error('ORGANIZATION_REQUIRED')
    }

    const email = normalizeEmail(input.email)
    const existingUser = await User.findOne({ email })
    if (existingUser) {
      throw new Error('EMAIL_IN_USE')
    }

    const passwordHash = await bcrypt.hash(input.password, 12)
    return User.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: input.role,
      organizationId,
    })
  }
}

export const authService = new AuthService()
