import { apiGet, apiPatch, apiPost } from '../../api/client.js'

// ----- Citizens -----

export function submitReport({ source, messageText, amountLost }) {
  return apiPost('/api/reports', {
    source,
    message_text: messageText,
    amount_lost: amountLost || '0', // sent as text so 120.500 stays exact
  })
}

export function listMyReports() {
  return apiGet('/api/reports/mine')
}

// ----- Staff -----

export function listAllReports(status) {
  return apiGet(status ? `/api/reports?status=${status}` : '/api/reports')
}

export function getReport(reportId) {
  return apiGet(`/api/reports/${reportId}`)
}

export function updateReportStatus(reportId, status) {
  return apiPatch(`/api/reports/${reportId}/status`, { status })
}

export function submitVictimReport({ victimName, victimPhone, source, messageText, amountLost }) {
  return apiPost('/api/reports/staff', {
    victim_name: victimName,
    victim_phone: victimPhone,
    source,
    message_text: messageText,
    amount_lost: amountLost || '0',
  })
}