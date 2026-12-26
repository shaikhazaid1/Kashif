import { apiPost } from '../../api/client.js'

export function analyseLink(url) {
  return apiPost('/api/links/analyse', { url })
}