import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { changePassword } from '../auth/authApi.js'
import PasswordInput from '../auth/components/PasswordInput.jsx'
import PasswordStrength from '../auth/components/PasswordStrength.jsx'
import { PASSWORD_MIN_LENGTH } from '../auth/passwordStrength.js'
import './account.css'

function ChangePasswordPage() {
  const { user, refreshUser } = useAuth()
  const navigate = useNavigate()
  const isForced = user.must_change_password

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const showMismatch = confirmPassword.length > 0 && confirmPassword !== newPassword
  const showMatch = confirmPassword.length > 0 && confirmPassword === newPassword

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      setError(`New password must be at least ${PASSWORD_MIN_LENGTH} characters.`)
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      await changePassword({ currentPassword, newPassword })
      await refreshUser()
      navigate(isForced ? '/home' : '/account', {
        replace: true,
        state: { passwordChanged: true },
      })
    } catch (err) {
      setError(err.message)
      setCurrentPassword('')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="account-page account-page--narrow">
      <section className="account-card">
        <h1 className="account-card__name">Change password</h1>

        {isForced && (
          <p className="account-notice" role="note">
            Your account is using a temporary password from the administrator.
            Choose a new password only you know before you continue.
          </p>
        )}

        <form className="password-form" onSubmit={handleSubmit} method="post" noValidate>
          <div className="field">
            <label className="field__label" htmlFor="current-password">
              {isForced ? 'Temporary password' : 'Current password'}
            </label>
            <PasswordInput
              id="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="new-password">New password</label>
            <PasswordInput
              id="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
            />
            <PasswordStrength password={newPassword} />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="confirm-password">Confirm new password</label>
            <PasswordInput
              id="confirm-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              aria-invalid={showMismatch}
            />
            {showMismatch && <span className="field__error">✕ Passwords do not match</span>}
            {showMatch && <span className="field__success">✓ Passwords match</span>}
          </div>

          {error && <p className="field__error" role="alert">{error}</p>}

          <div className="password-form__actions">
            {!isForced && (
              <button type="button" className="btn btn--secondary" onClick={() => navigate('/account')}>
                Cancel
              </button>
            )}
            <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Change password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default ChangePasswordPage