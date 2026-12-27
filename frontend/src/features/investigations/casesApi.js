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