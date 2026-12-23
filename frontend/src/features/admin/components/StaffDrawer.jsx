import { useState } from 'react'
import { activateStaff, deactivateStaff, resetStaffMfa } from '../adminApi.js'

const ROLE_LABELS = { employee: 'Employee', admin: 'Admin' }

const CONFIRM_TEXT = {
  deactivate: (name) =>
    `Deactivate ${name}? They will be signed out right away and cannot sign in until you activate the account again.`,
  resetMfa: (name) =>
    `Reset two-step verification for ${name}? Their current authenticator code will stop working and they must set it up again.`,
}

function formatDate(value) {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatPhone(phone) {
  return `${phone.slice(0, 4)} ${phone.slice(4)}`
}

function StaffDrawer({ member, isSelf, onUpdated }) {
  const [confirming, setConfirming] = useState(null)
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)

  const initials = `${member.first_name[0]}${member.last_name[0]}`

  async function runAction(action) {
    setError('')
    setIsWorking(true)
    try {
      const updated = await action(member.id)
      onUpdated(updated)
      setConfirming(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsWorking(false)
    }
  }

  function confirmAction() {
    const action = confirming === 'deactivate' ? deactivateStaff : resetStaffMfa
    runAction(action)
  }

  return (
    <div className="staff-drawer">
      <div className="staff-drawer__profile">
        <span className="staff-drawer__avatar" aria-hidden="true">{initials}</span>
        <div>
          <p className="staff-drawer__name">{member.first_name} {member.last_name}</p>
          <div className="staff-drawer__badges">
            <span className={`staff-drawer__pill staff-drawer__pill--${member.is_active ? 'safe' : 'danger'}`}>
              ● {member.is_active ? 'Active' : 'Disabled'}
            </span>
            <span className={`staff-drawer__pill staff-drawer__pill--${member.mfa_enabled ? 'safe' : 'suspicious'}`}>
              {member.mfa_enabled ? '✓ Two-step on' : 'Two-step pending'}
            </span>
          </div>
        </div>
      </div>

      <section className="staff-drawer__section">
        <h3 className="staff-drawer__heading">Account</h3>
        <dl className="staff-drawer__info">
          <div><dt>Email</dt><dd className="staff-drawer__mono">{member.email}</dd></div>
          <div><dt>Phone</dt><dd className="staff-drawer__mono">{formatPhone(member.phone)}</dd></div>
          <div><dt>Role</dt><dd>{ROLE_LABELS[member.role]}</dd></div>
          <div><dt>Created</dt><dd>{formatDate(member.created_at)}</dd></div>
        </dl>
      </section>

      <section className="staff-drawer__section">
        <h3 className="staff-drawer__heading">Actions</h3>

        {isSelf ? (
          <p className="staff-drawer__hint">You cannot change your own account from here.</p>
        ) : (
          <>
            <div className="staff-drawer__action">
              <div>
                <p className="staff-drawer__label">Two-step verification</p>
                <p className="staff-drawer__hint">
                  {member.mfa_enabled
                    ? 'Use this if they lost their phone.'
                    : 'Not set up yet, so there is nothing to reset.'}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={!member.mfa_enabled || isWorking}
                onClick={() => setConfirming('resetMfa')}
              >
                Reset
              </button>
            </div>

            <div className="staff-drawer__action">
              <div>
                <p className="staff-drawer__label">Access</p>
                <p className="staff-drawer__hint">
                  {member.is_active
                    ? 'Block this account from signing in.'
                    : 'Allow this account to sign in again.'}
                </p>
              </div>
              {member.is_active ? (
                <button
                  type="button"
                  className="btn btn--danger"
                  disabled={isWorking}
                  onClick={() => setConfirming('deactivate')}
                >
                  Deactivate
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={isWorking}
                  onClick={() => runAction(activateStaff)}
                >
                  {isWorking ? 'Activating…' : 'Activate'}
                </button>
              )}
            </div>

            {confirming && (
              <div className="staff-drawer__confirm" role="alert">
                <p>{CONFIRM_TEXT[confirming](member.first_name)}</p>
                <div className="staff-drawer__confirm-actions">
                  <button type="button" className="btn btn--secondary" onClick={() => setConfirming(null)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn--danger" disabled={isWorking} onClick={confirmAction}>
                    {isWorking ? 'Working…' : confirming === 'deactivate' ? 'Deactivate' : 'Reset'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {error && <p className="field__error" role="alert">{error}</p>}
      </section>
    </div>
  )
}

export default StaffDrawer