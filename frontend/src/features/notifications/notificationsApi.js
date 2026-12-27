import { apiGet, apiPost } from '../../api/client.js'

export function listNotifications() {
  return apiGet('/api/notifications')
}

export function markRead(id) {
  return apiPost(`/api/notifications/${id}/read`, {})
}

export function markAllRead() {
  return apiPost('/api/notifications/read-all', {})
}