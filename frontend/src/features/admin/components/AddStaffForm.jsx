import { useState } from 'react'
import { createStaff } from '../adminApi.js'

const EMPTY_FORM = { firstName: '', lastName: '', email: '', phone: '', role: 'employee' }

const ROLE_OPTIONS = [
  { value: 'employee', label: 'Employee', hint: 'Reviews reports and investigates cases.' },
  { value: 'admin', label: 'Admin', hint: 'Can also manage staff accounts and view the audit log.' },
]

function validate(form) {
  if (form.firstName.trim().length < 2) return 'First name must be at least 2 characters.'
  if (form.lastName.trim().length < 2) return 'Last name must be at least 2 characters.'
  if (!form.email.includes('@')) return 'Enter a valid email address.'
  if (!/^[0-9]{8}$/.test(form.phone)) return 'Phone number must be 8 digits.'
  return null
}

function AddStaffForm({ onCreated, onCancel }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateField(event) {
    const { name, value } = event.target
    const cleanValue = name === 'phone' ? value.replace(/\D/g, '').slice(0, 8) : value
    setForm((current) => ({ ...current, [name]: cleanValue }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const validationError = validate(form)
    if (validationError) {
      setError(validationError)
      return
    }

    setIsSubmitting(true)
    try {
      const result = await createStaff({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone,
        role: form.role,
      })
      onCreated(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="staff-form" onSubmit={handleSubmit} noValidate>
      <div className="staff-form__row">
        <div className="field">
          <label className="field__label" htmlFor="staff-first-name">First name</label>
          <input id="staff-first-name" name="firstName" className="input" value={form.firstName} onChange={updateField} autoComplete="off" autoFocus />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="staff-last-name">Last name</label>
          <input id="staff-last-name" name="lastName" className="input" value={form.lastName} onChange={updateField} autoComplete="off" />
        </div>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="staff-email">Work email</label>
        <input id="staff-email" name="email" type="email" className="input" value={form.email} onChange={updateField} autoComplete="off" />
      </div>

      <div className="field">
        <label className="field__label" htmlFor="staff-phone">Phone</label>
        <div className="input-group">
          <span className="input-group__prefix">+973</span>
          <input id="staff-phone" name="phone" inputMode="numeric" className="input input-group__field" value={form.phone} onChange={updateField} autoComplete="off" />
        </div>
      </div>

      <fieldset className="field staff-form__roles">
        <legend className="field__label">Role</legend>
        {ROLE_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={`staff-role${form.role === option.value ? ' staff-role--selected' : ''}`}
          >
            <input
              type="radio"
              name="role"
              value={option.value}
              checked={form.role === option.value}
              onChange={updateField}
            />
            <span>
              <span className="staff-role__label">{option.label}</span>
              <span className="staff-role__hint">{option.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <p className="staff-form__note">
        A temporary password will be created. The new staff member sets up two-step verification on first sign-in.
      </p>

      {error && <p className="field__error" role="alert">{error}</p>}

      <div className="staff-form__actions">
        <button type="button" className="btn btn--secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
          {isSubmitting ? 'Creating…' : form.role === 'admin' ? 'Create admin' : 'Create employee'}
        </button>
      </div>
    </form>
  )
}

export default AddStaffForm