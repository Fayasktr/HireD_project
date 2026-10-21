export const API_PREFIX = '/api/v1'

export const AUTH_ENDPOINTS = {
  LOGIN: `${API_PREFIX}/auth/admin/login`,
  REFRESH: `${API_PREFIX}/auth/refresh`,
  LOGOUT: `${API_PREFIX}/auth/logout`,
  ME: `${API_PREFIX}/auth/me`,
  SET_PASSWORD: `${API_PREFIX}/auth/set-password`,
  CHANGE_PASSWORD: `${API_PREFIX}/auth/admin/change-password`,
} as const

