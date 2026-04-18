import axios from 'axios'
import * as SecureStore from 'expo-secure-store'

/**
 * Change this to your machine's local IP when testing on a physical device.
 * On Android emulator use 10.0.2.2 instead of localhost.
 * On iOS simulator localhost works fine.
 */
export const BASE_URL = 'http://192.168.98.144:9000/api/v1'
// export const BASE_URL = 'http://10.0.2.2:9000/api/v1'  // Android emulator

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// Attach access token to every request
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// On 401, attempt token refresh
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      try {
        const refresh = await SecureStore.getItemAsync('refresh_token')
        if (!refresh) throw new Error('no refresh')
        const { data } = await axios.post(`${BASE_URL}/auth/token/refresh/`, { refresh })
        await SecureStore.setItemAsync('access_token', data.access)
        original.headers.Authorization = `Bearer ${data.access}`
        return api(original)
      } catch {
        await SecureStore.deleteItemAsync('access_token')
        await SecureStore.deleteItemAsync('refresh_token')
      }
    }
    return Promise.reject(error)
  }
)

export default api
