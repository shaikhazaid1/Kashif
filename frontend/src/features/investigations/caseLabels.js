export const CASE_STATUS = {
  open: { label: 'Open', badge: 'badge--warning' },
  closed: { label: 'Closed', badge: 'badge--neutral' },
}

export const LINK_STATUS = {
  suggested: { label: 'Needs review', badge: 'badge--warning' },
  approved: { label: 'Confirmed', badge: 'badge--success' },
  rejected: { label: 'Rejected', badge: 'badge--neutral' },
}

export function formatPercent(value) {
  return `${Math.round(value * 100)}%`
}