import { useEffect, useRef, useState } from 'react'
import OtpCodeInput from '../../components/auth/OtpCodeInput'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'

import { verifyResetOtp, resendOtp } from '../../services/auth/authService'
import { verifyOtpSchema } from '../../schemas/authSchema'

function VerifyResetOtpPage() {
  const location = useLocation()
  const navigate = useNavigate()

  const { email, message } = location.state || {}

  const [otp, setOtp] = useState('')
  const firstInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(60)
  const [resendMessage, setResendMessage] = useState('')

  useEffect(() => {
    if (!email) {
      // Prevent users from entering the reset flow without starting it from Forgot Password.
      navigate('/forgot-password', { replace: true })
    }
  }, [email, navigate])

  useEffect(() => {
    if (resendCooldown <= 0) return

    const timer = window.setInterval(() => {
      setResendCooldown((previous) => previous - 1)
    }, 1000)

    return () => window.clearInterval(timer)
  }, [resendCooldown])

  if (!email) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    const result = verifyOtpSchema.safeParse({ email, otp })

    if (!result.success) {
      setError(result.error.issues[0].message)
      return
    }

    setIsLoading(true)

    try {
      const response = await verifyResetOtp(result.data)

      // Keep the reset token in navigation state rather than localStorage.
      navigate('/reset-password', {
        state: { resetToken: response.resetToken },
      })
    } catch (error) {
      console.error('Reset OTP verification failed:', error)

      if (axios.isAxiosError(error)) {
        setError(error.response?.data?.message || 'OTP verification failed')
      } else {
        setError('Something went wrong. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) return

    setError('')
    setResendMessage('')
    setIsResending(true)

    try {
      const response = await resendOtp(email, 'password_reset')

      setResendMessage(response.message)
      setResendCooldown(60)
      setOtp('')
      firstInputRef.current?.focus()
    } catch (error) {
      console.error('Failed to resend reset OTP:', error)

      if (axios.isAxiosError(error)) {
        setError(error.response?.data?.message || 'Failed to resend OTP')
      } else {
        setError('Something went wrong. Please try again.')
      }
    } finally {
      setIsResending(false)
    }
  }

  return (
    <main className="min-h-screen bg-background px-6 py-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center">
        <div className="mb-10">
          <p className="text-center text-sm font-semibold tracking-wide text-accent">
            ASCEND
          </p>

          <h1 className="mt-6 font-serif text-5xl leading-tight text-primary">
            Verify your email
          </h1>

          {message && (
            <p className="mt-4 rounded-lg border border-border bg-accent-soft px-4 py-3 text-sm text-secondary">
              {message}
            </p>
          )}

          <p className="mt-3 text-sm text-muted">
            Enter the code sent to{' '}
            <span className="font-medium text-primary">{email}</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <OtpCodeInput
              value={otp}
              firstInputRef={firstInputRef}
              onChange={(value) => {
                setOtp(value)
                setError('')
              }}
            />

            {error && (
              <p role="alert" className="mt-3 rounded-lg border border-error/20 bg-error/10 px-3 py-2 text-sm text-error">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-lg bg-primary px-4 py-3 font-medium text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? 'Verifying...' : 'Verify code'}
          </button>

          <div className="text-center">
            {resendMessage && (
              <p
                role="status"
                className="mb-3 rounded-lg border border-success/20 bg-success/10 px-3 py-2 text-sm text-success"
              >
                {resendMessage}
              </p>
            )}

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={isResending || resendCooldown > 0}
              className="text-sm font-medium text-accent transition hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isResending
                ? 'Sending...'
                : resendCooldown > 0
                  ? `Resend OTP in ${resendCooldown}s`
                  : 'Resend OTP'}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}

export default VerifyResetOtpPage
