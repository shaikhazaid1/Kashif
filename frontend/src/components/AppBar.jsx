import { useLocation } from 'react-router'
import { useTheme } from '../hooks/useTheme.js'
import { useAuth } from '../features/auth/AuthContext.jsx'
import { getPageMeta } from '../config/navigation.js'
import { MoonIcon, SunIcon } from './ThemeIcons.jsx'
import Icon from './Icon.jsx'
import NotificationBell from '../features/notifications/components/NotificationBell.jsx'

function AppBar({ collapsed, onToggleSidebar }) {
  const { pathname } = useLocation()
  const page = getPageMeta(pathname)
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const { user } = useAuth()

  return (
    <header className="app-bar">
      <button
        type="button"
        className="app-bar__icon-button app-bar__toggle"
        onClick={onToggleSidebar}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
      >
        <Icon name="panel" />
      </button>

      <span className="app-bar__divider" aria-hidden="true" />

      <span className="app-bar__title">
        <Icon name={page.icon} />
        {page.label}
      </span>

      <div className="app-bar__actions">
        {/* FR-14: only staff get notifications */}
        {user && user.role !== 'citizen' && <NotificationBell />}

        <button type="button" className="app-bar__button" lang="ar" disabled title="Arabic is coming soon">
          العربية
        </button>
        <button
          type="button"
          className="app-bar__icon-button"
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

export default AppBar