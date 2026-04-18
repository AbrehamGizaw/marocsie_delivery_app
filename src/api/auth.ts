import axios from 'axios'
import { BASE_URL } from './axios'

export type LoginResult = {
  access: string
  refresh: string
  role: string
  full_name: string
  phone: string
  org_name?: string
  tin_no?: string
  userId: number
}

/**
 * Login with username / phone number / TIN no + password.
 * Returns decoded JWT payload with role info.
 */
export async function login(credential: string, password: string): Promise<LoginResult> {
  const { data } = await axios.post(`${BASE_URL}/auth/login/`, {
    username: credential.trim(),
    password,
  })

  // Decode the access token payload (base64 middle part)
  const payload = JSON.parse(atob(data.access.split('.')[1]))

  return {
    access: data.access,
    refresh: data.refresh,
    role: payload.role,
    full_name: payload.full_name ?? '',
    phone: payload.phone ?? '',
    org_name: payload.org_name,
    tin_no: payload.tin_no,
    userId: payload.user_id ?? 0,
  }
}

export async function refreshTokens(refresh: string) {
  const { data } = await axios.post(`${BASE_URL}/auth/token/refresh/`, { refresh })
  return data as { access: string }
}
