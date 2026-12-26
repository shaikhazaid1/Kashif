export const SOURCE_LABELS = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  email: 'Email',
  phone_call: 'Phone call',
  website: 'Website',
  other: 'Other',
}

export const STATUS = {
  new: { label: 'Received', badge: 'badge--neutral' },
  under_review: { label: 'Under review', badge: 'badge--warning' },
  closed: { label: 'Closed', badge: 'badge--success' },
}

export const INDICATOR_LABELS = {
  url: 'Link',
  domain: 'Domain',
  phone: 'Phone',
  iban: 'IBAN',
  email: 'Email',
}

export function formatAmount(value) {
  return `${Number(value).toFixed(3)} BD`
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// A short, readable reference for citizens, e.g. "AEE057F4"
export function shortRef(id) {
  return id.slice(0, 8).toUpperCase()
}