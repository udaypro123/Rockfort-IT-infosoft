import bcrypt from 'bcryptjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '../src/config/env.js'

const userModelMock = vi.hoisted(() => ({
  findOne: vi.fn(),
}))

vi.mock('../src/models/user.model.js', () => ({
  User: userModelMock,
}))

vi.mock('../src/models/organization.model.js', () => ({
  Organization: {},
}))

function makeUser() {
  const values: Record<string, unknown> = {
    passwordHash: 'old-password-hash',
  }
  const user = {
    get: (key: string) => values[key],
    set: (key: string, value: unknown) => {
      if (value === undefined) {
        delete values[key]
      } else {
        values[key] = value
      }
    },
    save: vi.fn().mockResolvedValue(undefined),
  }
  return { user, values }
}

describe('password reset OTP', () => {
  const originalEnvironment = env.NODE_ENV

  beforeEach(() => {
    env.NODE_ENV = 'test'
    userModelMock.findOne.mockReset()
  })

  afterEach(() => {
    env.NODE_ENV = originalEnvironment
  })

  it('creates a hashed six-digit OTP that expires in ten minutes', async () => {
    const { user, values } = makeUser()
    userModelMock.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    })
    const { authService } = await import('../src/dbc/auth.dbc.js')
    const beforeRequest = Date.now()

    const result = await authService.requestPasswordReset('USER@example.com')

    expect(result.demoOtp).toMatch(/^\d{6}$/)
    expect(values.passwordResetOtpHash).not.toBe(result.demoOtp)
    expect(values.passwordResetOtpExpiresAt).toBeInstanceOf(Date)
    const expiry = (values.passwordResetOtpExpiresAt as Date).getTime()
    expect(expiry).toBeGreaterThanOrEqual(beforeRequest + 10 * 60 * 1000)
    expect(userModelMock.findOne).toHaveBeenCalledWith({ email: 'user@example.com' })
  })

  it('resets the password once when the OTP is valid', async () => {
    const { user, values } = makeUser()
    userModelMock.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    })
    const { authService } = await import('../src/dbc/auth.dbc.js')
    const requestResult = await authService.requestPasswordReset('user@example.com')
    const otp = requestResult.demoOtp
    if (!otp) throw new Error('Expected demo OTP in test environment')

    await expect(
      authService.resetPasswordWithOtp('user@example.com', otp, 'NewPassword!2026'),
    ).resolves.toEqual({ message: 'Password reset successfully' })

    expect(await bcrypt.compare('NewPassword!2026', String(values.passwordHash))).toBe(true)
    expect(values.passwordResetOtpHash).toBeUndefined()
    await expect(
      authService.resetPasswordWithOtp('user@example.com', otp, 'AnotherPassword!2026'),
    ).rejects.toThrow('INVALID_OR_EXPIRED_OTP')
  })

  it('rejects expired OTPs and never reveals codes in production', async () => {
    const { user } = makeUser()
    userModelMock.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    })
    const { authService } = await import('../src/dbc/auth.dbc.js')
    const requestResult = await authService.requestPasswordReset('user@example.com')
    const otp = requestResult.demoOtp
    if (!otp) throw new Error('Expected demo OTP in test environment')

    user.set('passwordResetOtpExpiresAt', new Date(Date.now() - 1))
    await expect(
      authService.resetPasswordWithOtp('user@example.com', otp, 'NewPassword!2026'),
    ).rejects.toThrow('INVALID_OR_EXPIRED_OTP')

    env.NODE_ENV = 'production'
    userModelMock.findOne.mockClear()
    await expect(
      authService.requestPasswordReset('user@example.com'),
    ).rejects.toThrow('PASSWORD_RESET_EMAIL_NOT_CONFIGURED')
    expect(userModelMock.findOne).not.toHaveBeenCalled()
  })

  it('returns a generic response for an unknown email without an OTP', async () => {
    userModelMock.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(null),
    })
    const { authService } = await import('../src/dbc/auth.dbc.js')

    const result = await authService.requestPasswordReset('unknown@example.com')

    expect(result).not.toHaveProperty('demoOtp')
    expect(result.message).toMatch(/If the account exists/)
  })
})
