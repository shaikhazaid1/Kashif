import { apiGet, apiPost } from '../../api/client.js'

export function getCaseEvidence(caseId) {
  return apiGet(`/api/blocking/cases/${caseId}`)
}

export function requestBlocking(caseId, indicatorId, reason) {
  return apiPost('/api/blocking', { case_id: caseId, indicator_id: indicatorId, reason })
}

export function approveBlocking(blockId) {
  return apiPost(`/api/blocking/${blockId}/approve`, {})
}

export function rejectBlocking(blockId) {
  return apiPost(`/api/blocking/${blockId}/reject`, {})
}