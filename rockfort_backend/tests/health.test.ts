import { describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app.js'

describe('GET /api/health', () => {
  it('returns a healthy backend response', async () => {
    const response = await request(createApp()).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body.status).toBe('ok')
    expect(response.body.service).toBe('rockfort-backend')
  })

  describe('protected auth routes', () => {
    it('rejects requests without a bearer token', async () => {
      const meResponse = await request(createApp()).get('/api/auth/me')
      const usersResponse = await request(createApp()).get('/api/auth/users')

      expect(meResponse.status).toBe(401)
      expect(usersResponse.status).toBe(401)
    })

    describe('public auth input validation', () => {
      it('rejects invalid registration and login bodies', async () => {
        const registrationResponse = await request(createApp())
          .post('/api/auth/register')
          .send({ organizationName: 'A', name: '', email: 'not-an-email', password: 'short' })
        const loginResponse = await request(createApp())
          .post('/api/auth/login')
          .send({ email: 'not-an-email', password: '' })

        expect(registrationResponse.status).toBe(400)
        expect(registrationResponse.body.message).toBe('Invalid registration data')
        expect(loginResponse.status).toBe(400)
        expect(loginResponse.body.message).toBe('Invalid login data')
      })
    })

    describe('public password reset routes', () => {
      it('rejects invalid email, OTP, and password inputs', async () => {
        const invalidEmail = await request(createApp())
          .post('/api/auth/forgot-password')
          .send({ email: 'not-an-email' })
        const invalidOtp = await request(createApp())
          .post('/api/auth/reset-password')
          .send({ email: 'user@example.com', otp: '12ab', password: 'valid-password' })
        const shortPassword = await request(createApp())
          .post('/api/auth/reset-password')
          .send({ email: 'user@example.com', otp: '123456', password: 'short' })

        expect(invalidEmail.status).toBe(400)
        expect(invalidOtp.status).toBe(400)
        expect(shortPassword.status).toBe(400)
      })
    })

    describe('protected expense routes', () => {
      it('rejects expense reads and writes without authentication', async () => {
        const readResponse = await request(createApp()).get('/api/expenses')
        const writeResponse = await request(createApp())
          .post('/api/expenses')
          .send({})

        expect(readResponse.status).toBe(401)
        expect(writeResponse.status).toBe(401)
      })

      describe('protected document routes', () => {
        it('rejects document reads, uploads and downloads without authentication', async () => {
          const readResponse = await request(createApp()).get('/api/documents')
          const uploadResponse = await request(createApp())
            .post('/api/documents')
            .attach('file', Buffer.from('test'), 'test.pdf')
          const downloadResponse = await request(createApp())
            .get('/api/documents/507f1f77bcf86cd799439011/download')

          expect(readResponse.status).toBe(401)
          expect(uploadResponse.status).toBe(401)
          expect(downloadResponse.status).toBe(401)
        })

        describe('protected notification and activity routes', () => {
          it('rejects notifications and activity logs without authentication', async () => {
            const notificationsResponse = await request(createApp()).get('/api/notifications')
            const activityResponse = await request(createApp()).get('/api/notifications/activity')

            expect(notificationsResponse.status).toBe(401)
            expect(activityResponse.status).toBe(401)
          })
        })
      })
    })
  })
})
