import { useState } from 'react'

function TempPasswordNotice({ result, onDone }) {
  const [copied, setCopied] = useState(false)

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(result.temporary_password)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="temp-password">
      <p className="temp-password__intro">
        <strong>{result.user.first_name} {result.user.last_name}</strong> can now sign in with{' '}
        <span className="temp-password__email">{result.user.email}</span> and this temporary password:
      </p>

      <div className="temp-password__box">
        <code className="temp-password__value">{result.temporary_password}</code>
        <button type="button" className="btn btn--secondary" onClick={copyPassword}>
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>

      <p className="temp-password__warning" role="note">
        ⚠ This password is shown only once. Share it with the employee in person or through a secure channel. Never send it by email.
      </p>

      <div className="staff-form__actions">
        <button type="button" className="btn btn--primary" onClick={onDone}>Done</button>
      </div>
    </div>
  )
}

export default TempPasswordNotice