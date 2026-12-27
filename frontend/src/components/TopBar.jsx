import { Link, NavLink } from 'react-router'
import { useTheme } from '../hooks/useTheme.js'
import { useAuth } from '../features/auth/AuthContext.jsx'
import { MoonIcon, SunIcon } from './ThemeIcons.jsx'
import NotificationBell from '../features/notifications/components/NotificationBell.jsx'

function TopBar() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const { user, logout } = useAuth()

  return (
    <header className="topbar">
      <Link to="/" className="topbar__brand">Kashif</Link>

      {user && (
        <nav className="topbar__nav" aria-label="Main">
          <NavLink to="/home" className="topbar__link">Home</NavLink>
          {user.role === 'admin' && (
            <NavLink to="/admin/staff" className="topbar__link">Staff</NavLink>
          )}
        </nav>
      )}

      <div className="topbar__actions">
        {user && (
          <>
            {/* FR-14: only staff get notifications */}
            {user.role !== 'citizen' && <NotificationBell />}
            <span className="topbar__user">{user.first_name}</span>
            <button type="button" className="topbar__button" onClick={logout}>
              Sign out
            </button>
          </>
        )}

        <button
          type="button"
          className="topbar__button"
          lang="ar"
          disabled
          title="Arabic is coming soon"
        >
          العربية
        </button>

        <button
          type="button"
          className="topbar__icon-button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={isDark}
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
        </button>
      </div>
    </header>
  )
}

export default TopBar