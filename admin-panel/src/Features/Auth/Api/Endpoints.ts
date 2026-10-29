export const API_PREFIX = '/api/v1'

export const AUTH_ENDPOINTS = {
  LOGIN: `${API_PREFIX}/admin/auth/login`,
  REFRESH: `${API_PREFIX}/admin/auth/refresh`,
  LOGOUT: `${API_PREFIX}/admin/auth/logout`,
  ME: `${API_PREFIX}/admin/auth/me`,
  SET_PASSWORD: `${API_PREFIX}/auth/set-password`,
  FORGOT_PASSWORD: `${API_PREFIX}/auth/admin/forgot-password`,
  CHANGE_PASSWORD: `${API_PREFIX}/auth/admin/change-password`,
} as const
