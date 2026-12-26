import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import Icon from '../../components/Icon.jsx'
import EditProfileForm from './components/EditProfileForm.jsx'
import './account.css'

const ROLE_LABELS = {
    citizen: 'Citizen',
    employee: 'Employee',
    admin: 'Admin',
}

function formatPhone(phone) {
    return `${phone.slice(0, 4)} ${phone.slice(4)}`
}

function formatDate(value) {
    return new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
}

function AccountPage() {
    const { user, logout, refreshUser } = useAuth()
    const location = useLocation()
    const passwordChanged = location.state?.passwordChanged
    const [isEditing, setIsEditing] = useState(false)
    const [detailsSaved, setDetailsSaved] = useState(false)

    const initials = `${user.first_name[0]}${user.last_name[0]}`
    const isStaff = user.role !== 'citizen'

    async function handleSaved() {
        await refreshUser() // reload the user so the whole app shows the new details
        setIsEditing(false)
        setDetailsSaved(true)
    }

    function startEditing() {
        setDetailsSaved(false)
        setIsEditing(true)
    }

    return (
        <div className="account-page">
            {passwordChanged && (
                <p className="account-success" role="status">✓ Your password was changed.</p>
            )}
            {detailsSaved && (
                <p className="account-success" role="status">✓ Your details were updated.</p>
            )}

            <section className="account-card account-card--profile">
                <span className="account-card__avatar" aria-hidden="true">{initials}</span>
                <div>
                    <h1 className="account-card__name">{user.first_name} {user.last_name}</h1>
                    <span className="account-card__role">{ROLE_LABELS[user.role]}</span>
                </div>
            </section>

            <section className="account-card">
                <div className="account-card__header">
                    <h2 className="account-card__title">Personal information</h2>
                    {!isEditing && (
                        <button type="button" className="btn btn--secondary" onClick={startEditing}>
                            Edit
                        </button>
                    )}
                </div>

                <dl className="account-info">
                    <div className="account-info__row">
                        <dt>First name</dt>
                        <dd>{user.first_name}</dd>
                    </div>
                    <div className="account-info__row">
                        <dt>Last name</dt>
                        <dd>{user.last_name}</dd>
                    </div>
                    {!isEditing && (
                        <>
                            <div className="account-info__row">
                                <dt>Email</dt>
                                <dd className="account-info__mono">{user.email}</dd>
                            </div>
                            <div className="account-info__row">
                                <dt>Phone</dt>
                                <dd className="account-info__mono">{formatPhone(user.phone)}</dd>
                            </div>
                        </>
                    )}
                    <div className="account-info__row">
                        <dt>Member since</dt>
                        <dd>{formatDate(user.created_at)}</dd>
                    </div>
                </dl>

                {isEditing ? (
                    <EditProfileForm
                        user={user}
                        onSaved={handleSaved}
                        onCancel={() => setIsEditing(false)}
                    />
                ) : (
                    <p className="account-card__note">
                        Your name and role can only be changed by an administrator.
                    </p>
                )}
            </section>

            <section className="account-card">
                <h2 className="account-card__title">Security</h2>

                {isStaff && (
                    <div className="account-card__row">
                        <div>
                            <p className="account-card__label">Two-step verification</p>
                            <p className="account-card__hint">A code from your authenticator app is needed to sign in.</p>
                        </div>
                        {user.mfa_enabled ? (
                            <span className="badge badge--success">✓ Enabled</span>
                        ) : (
                            <span className="badge badge--warning">Pending setup</span>
                        )}
                    </div>
                )}

                <div className="account-card__row">
                    <div>
                        <p className="account-card__label">Password</p>
                        <p className="account-card__hint">Use a strong password and never share it.</p>
                    </div>
                    <Link to="/account/password" className="btn btn--secondary">
                        Change password
                    </Link>
                </div>

                <div className="account-card__row">
                    <div>
                        <p className="account-card__label">Sign out</p>
                        <p className="account-card__hint">End your session on this device.</p>
                    </div>
                    <button type="button" className="btn btn--secondary account-card__signout" onClick={logout}>
                        <Icon name="logout" />
                        Sign out
                    </button>
                </div>
            </section>
        </div>
    )
}

export default AccountPage