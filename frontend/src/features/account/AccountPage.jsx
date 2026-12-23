import { useAuth } from '../auth/AuthContext.jsx'
import Icon from '../../components/Icon.jsx'
import './account.css'
import { Link, useLocation } from 'react-router'

const ROLE_LABELS = {
    citizen: 'Citizen',
    employee: 'Employee',
    admin: 'Admin',
}

function formatPhone(phone) {
    return `${phone.slice(0, 4)} ${phone.slice(4)}`
}

function AccountPage() {
    const { user, logout } = useAuth()
    const location = useLocation()
    const passwordChanged = location.state?.passwordChanged
    const initials = `${user.first_name[0]}${user.last_name[0]}`


    return (
        <div className="account-page">
            {passwordChanged && (
                <p className="account-success" role="status">✓ Your password was changed.</p>
            )}
            <section className="account-card account-card--profile">
                <span className="account-card__avatar" aria-hidden="true">{initials}</span>
                <div>
                    <h1 className="account-card__name">{user.first_name} {user.last_name}</h1>
                    <span className="account-card__role">{ROLE_LABELS[user.role]}</span>
                </div>
            </section>

            <section className="account-card">
                <h2 className="account-card__title">Personal information</h2>
                <dl className="account-info">
                    <div className="account-info__row">
                        <dt>First name</dt>
                        <dd>{user.first_name}</dd>
                    </div>
                    <div className="account-info__row">
                        <dt>Last name</dt>
                        <dd>{user.last_name}</dd>
                    </div>
                    <div className="account-info__row">
                        <dt>Email</dt>
                        <dd className="account-info__mono">{user.email}</dd>
                    </div>
                    <div className="account-info__row">
                        <dt>Phone</dt>
                        <dd className="account-info__mono">{formatPhone(user.phone)}</dd>
                    </div>
                </dl>
            </section>

            <section className="account-card">
                <h2 className="account-card__title">Security</h2>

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