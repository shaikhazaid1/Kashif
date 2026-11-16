import { NavLink } from 'react-router'
import { useAuth } from '../features/auth/AuthContext.jsx'
import { getNavGroups, PROFILE_PAGE } from '../config/navigation.js'
import Icon from './Icon.jsx'

function Sidebar({ collapsed }) {
  const { user } = useAuth()
  const groups = getNavGroups(user.role)
  const initials = `${user.first_name[0]}${user.last_name[0]}`

  return (
    <aside className={`sidebar${collapsed ? ' sidebar--collapsed' : ''}`}>
      <div className="sidebar__brand">
        <span className="sidebar__logo" aria-hidden="true">
          <Icon name="search" />
        </span>
        <span className="sidebar__label sidebar__brand-name">Kashif</span>
      </div>

      <nav className="sidebar__nav" aria-label="Main">
        {groups.map((group) => (
          <div className="sidebar__group" key={group.id}>
            {group.items.map((item) =>
              item.soon ? (
                <span
                  key={item.label}
                  className="sidebar__link sidebar__link--soon"
                  aria-disabled="true"
                  title={collapsed ? `${item.label} (coming soon)` : undefined}
                >
                  <Icon name={item.icon} />
                  <span className="sidebar__label">{item.label}</span>
                  <span className="sidebar__soon">Soon</span>
                </span>
              ) : (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="sidebar__link"
                  title={collapsed ? item.label : undefined}
                >
                  <Icon name={item.icon} />
                  <span className="sidebar__label">{item.label}</span>
                </NavLink>
              )
            )}
          </div>
        ))}
      </nav>

      <NavLink
        to={PROFILE_PAGE.to}
        className="sidebar__profile"
        title={collapsed ? 'Profile' : undefined}
      >
        <span className="sidebar__avatar" aria-hidden="true">{initials}</span>
        <span className="sidebar__label sidebar__profile-text">
          <span className="sidebar__name">{user.first_name} {user.last_name}</span>
          <span className="sidebar__role">{user.role}</span>
        </span>
      </NavLink>
    </aside>
  )
}

export default Sidebar