const ALL_ROLES = ['citizen', 'employee', 'admin']
const STAFF_ROLES = ['employee', 'admin']

export const NAV_GROUPS = [
  {
    id: 'overview',
    items: [{ to: '/home', label: 'Home', icon: 'home', roles: ALL_ROLES }],
  },
  {
    id: 'links',
    items: [
      { to: '/links/check', label: 'Check a link', icon: 'link', roles: ALL_ROLES },
      { to: '/reports/new', label: 'Report fraud', icon: 'flag', roles: ['citizen'] },
      { to: '/reports/mine', label: 'My reports', icon: 'inbox', roles: ['citizen'] },
    ],
  },
  {
    id: 'cases',
    items: [
      { to: '/staff/reports', label: 'Reports', icon: 'inbox', roles: STAFF_ROLES },
      { to: '/investigations', label: 'Investigations', icon: 'network', roles: STAFF_ROLES },
    ],
  },
  {
    id: 'admin',
    items: [
      { to: '/admin/staff', label: 'Staff', icon: 'users', roles: ['admin'] },
      { to: '/admin/audit-log', label: 'Audit log', icon: 'log', roles: ['admin'] },
    ],
  },
]

export const PROFILE_PAGE = { to: '/account', label: 'Profile', icon: 'user' }

export function getNavGroups(role) {
  return NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0)
}

export function getPageMeta(pathname) {
  if (pathname.startsWith(PROFILE_PAGE.to)) return PROFILE_PAGE

  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.to && pathname.startsWith(item.to)) return item
    }
  }
  return { label: 'Kashif', icon: 'home' }
}