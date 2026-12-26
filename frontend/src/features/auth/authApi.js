import { apiGet, apiPatch, apiPost } from '../../api/client.js'

export function login(email, password) {
  return apiPost('/api/auth/login', { email, password })
}


export function register({ firstName, lastName, email, phone, password }) {
  return apiPost('/api/auth/register', {
    first_name: firstName,
    last_name: lastName,
    email,
    phone,
    password,
  })
}

export function getMe() {
  return apiGet('/api/auth/me')
}

export function logout() {
  return apiPost('/api/auth/logout')
}

export function setupMfa() {
  return apiPost('/api/auth/mfa/setup')
}

export function verifyMfa(code) {
  return apiPost('/api/auth/mfa/verify', { code })
}


export function changePassword({ currentPassword, newPassword }) {
  return apiPost('/api/auth/change-password', {
    current_password: currentPassword,
    new_password: newPassword,
  })
}



export function updateProfile({ email, phone, currentPassword }) {
  return apiPatch('/api/auth/me', {
    email,
    phone,
    current_password: currentPassword || undefined, // not sent when empty
  })
}