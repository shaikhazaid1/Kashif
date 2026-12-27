import { apiGet, apiPost } from '../../api/client.js'

export function listStaff() {
  return apiGet('/api/admin/staff')
}

export function createStaff({ firstName, lastName, email, phone, role }) {
  return apiPost('/api/admin/staff', {
    first_name: firstName,
    last_name: lastName,
    email,
    phone,
    role,
  })
}

export function deactivateStaff(userId) {
  return apiPost(`/api/admin/staff/${userId}/deactivate`)
}

export function activateStaff(userId) {
  return apiPost(`/api/admin/staff/${userId}/activate`)
}

export function resetStaffMfa(userId) {
  return apiPost(`/api/admin/staff/${userId}/reset-mfa`)
}


export function listAuditLogs(action) {
  return apiGet(action ? `/api/admin/audit-logs?action=${action}` : '/api/admin/audit-logs')
}