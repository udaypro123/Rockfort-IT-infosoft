import axios from 'axios'
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Eye, EyeOff, HardHat, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../../shared/api/client'
import type { CurrentUser } from '../../../shared/types'
import './auth.css'

type AuthResponse = {
  token: string
  user: CurrentUser
}

type PasswordResetResponse = {
  message: string
  demoOtp?: string
}

export default function AuthPage() {
  const isSignup = useLocation().pathname === '/signup'
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetOtp, setResetOtp] = useState('')
  const [demoOtp, setDemoOtp] = useState('')
  const [resetPassword, setResetPassword] = useState('')
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request')
  const [resetError, setResetError] = useState('')
  const [resetMessage, setResetMessage] = useState('')
  const [passwordResetSuccess, setPasswordResetSuccess] = useState('')
  const [isResetSubmitting, setIsResetSubmitting] = useState(false)
  const [showResetPassword, setShowResetPassword] = useState(false)
  const [tokenExists] = useState(() => Boolean(localStorage.getItem('rockfort_token')))

  if (tokenExists) return <Navigate to="/dashboard" replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPasswordResetSuccess('')
    setIsSubmitting(true)
    const form = new FormData(event.currentTarget)
    const body = isSignup
      ? {
          organizationName: String(form.get('organizationName')),
          name: String(form.get('name')),
          email: String(form.get('email')),
          password: String(form.get('password')),
        }
      : {
          email: String(form.get('email')),
          password: String(form.get('password')),
        }

    try {
      const response = await api.post<AuthResponse>(
        isSignup ? '/auth/register' : '/auth/login',
        body,
      )
      localStorage.setItem('rockfort_token', response.data.token)
      navigate('/dashboard', { replace: true })
    } catch (requestError) {
      setError(
        axios.isAxiosError(requestError)
          ? requestError.response?.data?.message || 'Something went wrong. Please try again.'
          : 'Unable to connect. Check your internet connection and try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResetError('')
    setResetMessage('')
    setIsResetSubmitting(true)

    try {
      const response = await api.post<PasswordResetResponse>(
        '/auth/forgot-password',
        { email: resetEmail },
      )
      setResetMessage(response.data.message)
      if (response.data.demoOtp) {
        setDemoOtp(response.data.demoOtp)
        setResetStep('verify')
      }
    } catch (requestError) {
      setResetError(
        axios.isAxiosError(requestError)
          ? requestError.response?.data?.message || 'Could not generate a verification code.'
          : 'Unable to connect. Check your internet connection and try again.',
      )
    } finally {
      setIsResetSubmitting(false)
    }
  }

  async function submitPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResetError('')
    setIsResetSubmitting(true)

    try {
      const response = await api.post<{ message: string }>(
        '/auth/reset-password',
        { email: resetEmail, otp: resetOtp, password: resetPassword },
      )
      setPasswordResetSuccess(response.data.message + '. Sign in with your new password.')
      setEmail(resetEmail)
      setIsForgotPassword(false)
      setResetOtp('')
      setResetPassword('')
      setDemoOtp('')
      setResetMessage('')
      setShowResetPassword(false)
    } catch (requestError) {
      setResetError(
        axios.isAxiosError(requestError)
          ? requestError.response?.data?.message || 'Could not reset the password.'
          : 'Unable to connect. Check your internet connection and try again.',
      )
    } finally {
      setIsResetSubmitting(false)
    }
  }

  function openPasswordReset() {
    setResetEmail(email)
    setResetOtp('')
    setResetPassword('')
    setDemoOtp('')
    setResetStep('request')
    setResetError('')
    setResetMessage('')
    setPasswordResetSuccess('')
    setIsForgotPassword(true)
  }

  function returnToSignIn() {
    setIsForgotPassword(false)
    setResetError('')
    setResetMessage('')
    setDemoOtp('')
  }

  return (
    <main className="auth-layout">
      <section className="auth-story">
        <Link className="auth-logo" to="/login" aria-label="Rockfort home">
          <span className="auth-logo-icon"><Building2 size={22} /></span>
          <span>rockfort<span className="auth-logo-dot">.</span></span>
        </Link>

        <div className="auth-story-copy">
          <span className="auth-eyebrow"><HardHat size={15} /> CONSTRUCTION, IN CONTROL</span>
          <div className="auth-story-title">Every project.<br /><span>Built together.</span></div>
          <p>Bring your sites, teams and milestones into one clear construction workspace.</p>

          <div className="auth-illustration" aria-hidden="true">
            <div className="illustration-glow" />
            <div className="illustration-platform">
              <div className="illustration-grid">
                <span />
                <span />
                <span />
                <span />
              </div>
              <div className="illustration-building building-back" />
              <div className="illustration-building building-front" />
            </div>
            <div className="illustration-crane">
              <span />
              <span />
              <span />
            </div>
            <div className="illustration-status">
              <span className="illustration-status-icon"><Building2 size={17} /></span>
              <span><small>PROJECT PROGRESS</small><strong>82%</strong></span>
            </div>
            <div className="illustration-hardhat"><HardHat size={20} /></div>
          </div>

          <div className="auth-benefits">
            <div><CheckCircle2 size={17} /><span>Project progress, all in one place</span></div>
            <div><CheckCircle2 size={17} /><span>Teams connected from office to site</span></div>
            <div><ShieldCheck size={17} /><span>Your organization’s data stays yours</span></div>
          </div>
        </div>

        <div className="auth-story-footer">
          <span>BUILT FOR THE PEOPLE WHO BUILD</span>
          <span>© 2026 Rockfort</span>
        </div>
      </section>

      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="auth-mobile-logo">
            <span className="auth-logo-icon"><Building2 size={20} /></span>
            <strong>rockfort<span className="auth-logo-dot">.</span></strong>
          </div>

          {isForgotPassword ? (
            <>
              <div className="auth-heading">
                <span className="auth-form-eyebrow">ACCOUNT RECOVERY</span>
                <h2>Reset your password</h2>
                <p>Generate a demo verification code, then choose a new password.</p>
              </div>

              <form
                className="auth-form"
                onSubmit={resetStep === 'request' ? requestPasswordReset : submitPasswordReset}
              >
                <label htmlFor="resetEmail">Work email</label>
                <input
                  id="resetEmail"
                  type="email"
                  autoComplete="email"
                  value={resetEmail}
                  onChange={(event) => setResetEmail(event.target.value)}
                  readOnly={resetStep === 'verify'}
                  required
                />

                {resetStep === 'verify' && (
                  <>
                    <div className="auth-demo-otp" role="status">
                      <strong>Demo verification code</strong>
                      <code>{demoOtp}</code>
                      <span>This code expires in 10 minutes.</span>
                    </div>
                    <label htmlFor="resetOtp">Verification code</label>
                    <input
                      id="resetOtp"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={resetOtp}
                      onChange={(event) => setResetOtp(event.target.value)}
                      required
                    />
                    <label htmlFor="newPassword">New password</label>
                    <div className="auth-password-input">
                      <input
                        id="newPassword"
                        type={showResetPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        value={resetPassword}
                        onChange={(event) => setResetPassword(event.target.value)}
                        required
                      />
                      <button
                        type="button"
                        aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showResetPassword}
                        onClick={() => setShowResetPassword((shown) => !shown)}
                      >
                        {showResetPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </>
                )}

                {resetMessage && <div className="auth-success" role="status">{resetMessage}</div>}
                {resetError && <div className="auth-alert" role="alert">{resetError}</div>}
                <button className="auth-submit" type="submit" disabled={isResetSubmitting}>
                  <span>
                    {isResetSubmitting
                      ? 'Please wait…'
                      : resetStep === 'request'
                        ? 'Generate demo code'
                        : 'Reset password'}
                  </span>
                  {!isResetSubmitting && <ArrowRight size={17} />}
                </button>
              </form>
              <button className="auth-back-link" type="button" onClick={returnToSignIn}>
                <ArrowLeft size={15} /> Back to sign in
              </button>
            </>
          ) : (
            <>
              <div className="auth-heading">
                <span className="auth-form-eyebrow">{isSignup ? 'GET STARTED' : 'WELCOME BACK'}</span>
                <h2>{isSignup ? 'Create your workspace' : 'Sign in to Rockfort'}</h2>
                <p>{isSignup ? 'Set up your organization and bring your projects together.' : 'Enter your details to access your construction workspace.'}</p>
              </div>

              <form className="auth-form" onSubmit={submit}>
                {isSignup && (
                  <>
                    <label htmlFor="organizationName">Organization name</label>
                    <input id="organizationName" name="organizationName" autoComplete="organization" placeholder="e.g. Rockfort Builders" minLength={2} required />
                    <label htmlFor="name">Your full name</label>
                    <input id="name" name="name" autoComplete="name" placeholder="e.g. Aanya Sharma" minLength={2} required />
                  </>
                )}

                {passwordResetSuccess && (
                  <div className="auth-success" role="status">{passwordResetSuccess}</div>
                )}
                <label htmlFor="email">Work email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />

                <div className="auth-password-label">
                  <label htmlFor="password">Password</label>
                  {!isSignup && <span>Use your organization account</span>}
                </div>
                <div className="auth-password-input">
                  <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={isSignup ? 'new-password' : 'current-password'} placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'} minLength={isSignup ? 8 : undefined} required />
                  <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)}>
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>

                {!isSignup && (
                  <button className="auth-forgot-link" type="button" onClick={openPasswordReset}>
                    Forgot password?
                  </button>
                )}
                {error && <div className="auth-alert" role="alert">{error}</div>}

                <button className="auth-submit" type="submit" disabled={isSubmitting}>
                  <span>{isSubmitting ? 'Please wait…' : isSignup ? 'Create workspace' : 'Sign in'}</span>
                  {!isSubmitting && <ArrowRight size={17} />}
                </button>
              </form>

              <div className="auth-switch">
                {isSignup ? 'Already have a workspace?' : 'New to Rockfort?'}
                {' '}
                <Link to={isSignup ? '/login' : '/signup'}>
                  {isSignup ? 'Sign in' : 'Create an organization'}
                </Link>
              </div>
            </>
          )}
          <div className="auth-security-note"><ShieldCheck size={15} /> Secure access for your construction team</div>
        </div>
      </section>
    </main>
  )
}
