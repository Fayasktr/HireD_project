/**
 * Central API Endpoints & Base URL Configuration
 * Base URL is sourced from environment variables (.env -> VITE_API_BASE_URL)
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://api.hired.com'
).replace(/\/+$/, '');

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `${API_BASE_URL}/api/auth/company-login`,
    FORGOT_PASSWORD: `${API_BASE_URL}/api/auth/forgot-password`,
    VERIFY_TOKEN: `${API_BASE_URL}/api/auth/verify`,
  },
  COMPANY: {
    PROFILE: `${API_BASE_URL}/api/company/profile`,
    OPERATIONS: `${API_BASE_URL}/api/company/operations`,
    FLEET_STATUS: `${API_BASE_URL}/api/company/fleet`,
  },
} as const;

export default API_ENDPOINTS;
