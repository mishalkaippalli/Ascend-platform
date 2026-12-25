import axios, { type InternalAxiosRequestConfig } from 'axios'
import {
  getAccessToken,
  setAccessToken,
} from './tokenHolder'
import type { ApiResponse } from '../../types/auth'

export const ACCOUNT_BLOCKED_EVENT = 'auth:account-blocked'

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
})

export async function refreshAccessToken(): Promise<string> {
  const response = await api.post<ApiResponse<{ accessToken: string }>>('/auth/refresh')
  return response.data.data.accessToken
}

api.interceptors.request.use((config) => {
  const accessToken = getAccessToken()


  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`                                        // Attach the in-memory access token to authenticated API requests.
  }

  return config
})

api.interceptors.response.use(
  (response) => {
    return response
  },
  async (error) => {
    const originalRequest =
      error.config as RetryableRequestConfig | undefined

    const isRefreshRequest = originalRequest?.url === '/auth/refresh'

    const blockedResponse = axios.isAxiosError<{
      errors?: { code?: string }
    }>(error)
      ? error.response
      : undefined

    if (
      blockedResponse?.status === 403 &&
      blockedResponse.data?.errors?.code === 'ACCOUNT_BLOCKED' &&
      originalRequest?.url !== '/auth/login'
    ) {
      window.dispatchEvent(new Event(ACCOUNT_BLOCKED_EVENT))
      return Promise.reject(error)
    }

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isRefreshRequest
    ) {
      originalRequest._retry = true

      try {
        const accessToken = await refreshAccessToken()

        setAccessToken(accessToken)

      
        originalRequest.headers.Authorization = `Bearer ${accessToken}`                                     // Retry the failed request using the newly refreshed access token.

        return api(originalRequest)
      } catch (refreshError) {
        if (axios.isAxiosError(refreshError) && refreshError.response?.status === 429) {
          return Promise.reject(refreshError)
        }

        console.error('Session refresh failed:', refreshError)
      }
    }

    return Promise.reject(error)
  },
)

export default api
