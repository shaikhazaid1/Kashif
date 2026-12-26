import { useState } from 'react'
import { updateProfile } from '../../auth/authApi.js'

function EditProfileForm({ user, onSaved, onCancel }) {
  const [email, setEmail] = useState(user.email)
  const [phone, setPhone] = useState(user.phone.replace(/^\+973/, ''))
  const [currentPassword, setCurrentPassword] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const emailChanged = email.trim().toLowerCase() !== user.email

  async function handleSubmit(event) {
    event.preventDefault()

    if (!/^[0-9]{8}$/.test(phone)) {
      setError('Phone number must be 8 digits.')
      return
    }
    if (emailChanged && !currentPassword) {
      setError('Please enter your current password to change your email.')
      return
    }

    setError('')
    setIsSaving(true)
    try {
      await updateProfile({
        email: email.trim(),
        phone,
        currentPassword: emailChanged ? currentPassword : undefined,
      })
      await onSaved()
    } catch (err) {
      setError(err.message)
      setIsSaving(false)
    }
  }

  return (
    <form className="profile-form" onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="field">
        <label htmlFor="profile-email" className="field__label">Email</label>
        <input
          id="profile-email"
          className="input"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          maxLength={255}
          disabled={isSaving}
        />
      </div>

      <div className="field">
        <label htmlFor="profile-phone" className="field__label">Mobile number</label>
        <div className="input-group">
          <span className="input-group__prefix">+973</span>
          <input
            id="profile-phone"
            className="input input-group__field"
            type="tel"
            inputMode="numeric"
            value={phone}
            onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 8))}
            autoComplete="tel-national"
            disabled={isSaving}
          />
        </div>
      </div>

      {emailChanged && (
        <div className="field">
          <label htmlFor="profile-password" className="field__label">Current password</label>
          <input
            id="profile-password"
            className="input"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            disabled={isSaving}
          />
          <p className="field__hint">Your email is used to sign in, so we need your password to change it.</p>
        </div>
      )}

      <div className="profile-form__actions">
        <button type="button" className="btn btn--secondary" onClick={onCancel} disabled={isSaving}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}

export default EditProfileForm