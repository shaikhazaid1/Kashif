import { apiGet, apiPatch, apiPost } from '../../api/client.js'

export function listCases() {
  return apiGet('/api/cases')
}

export function getCase(caseId) {
  return apiGet(`/api/cases/${caseId}`)
}

export function approveLink(caseId, reportId) {
  return apiPost(`/api/cases/${caseId}/reports/${reportId}/approve`)
}

export function rejectLink(caseId, reportId) {
  return apiPost(`/api/cases/${caseId}/reports/${reportId}/reject`)
}

export function updateCaseStatus(caseId, status) {
  return apiPatch(`/api/cases/${caseId}/status`, { status })
}

// ----- Case summary and PDF report (FR-15, FR-16) -----

// Same server address the rest of the app uses. If client.js uses a different
// variable for it, use that one here instead.

export function getSummary(caseId) {
  return apiGet(`/api/cases/${caseId}/summary`)
}

export function saveSummary(caseId, text) {
  return apiPatch(`/api/cases/${caseId}/summary`, { text })
}

export function approveSummary(caseId, text) {
  return apiPost(`/api/cases/${caseId}/summary/approve`, { text })
}

// A PDF is a file, not JSON, so this one uses fetch directly
export async function downloadCasePdf(caseId) {
  // Same relative path and cookie settings as client.js, so it goes through the same proxy
  const response = await fetch(`/api/cases/${caseId}/report.pdf`, {
    credentials: 'same-origin',
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.detail ?? 'Could not download the report.')
  }

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `kashif-case-${caseId.slice(0, 8)}.pdf`
  link.click()
  URL.revokeObjectURL(url) // free the memory
}