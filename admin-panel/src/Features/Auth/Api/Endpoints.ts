export const API_PREFIX = '/api/v1'

export const AUTH_ENDPOINTS = {
  LOGIN: `${API_PREFIX}/staff/auth/login`,
  REFRESH: `${API_PREFIX}/staff/auth/refresh`,
  LOGOUT: `${API_PREFIX}/staff/auth/logout`,
  ME: `${API_PREFIX}/staff/auth/me`,
  SET_PASSWORD: `${API_PREFIX}/auth/set-password`,
  FORGOT_PASSWORD: `${API_PREFIX}/auth/staff/forgot-password`,
  CHANGE_PASSWORD: `${API_PREFIX}/auth/staff/change-password`,
} as const
