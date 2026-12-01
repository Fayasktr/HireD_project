/**
 * Central API Endpoints & Base URL Configuration
 * Base URL is sourced from environment variables (.env -> VITE_API_BASE_URL)
 */

export const API_BASE_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'https://3d8809l7-3000.inc1.devtunnels.ms'
).replace(/\/+$/, '');

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `${API_BASE_URL}/api/v1/company/auth/login`,
    SETUP_PASSWORD: `${API_BASE_URL}/api/v1/company/auth/setup-password`,
    CHANGE_PASSWORD: `${API_BASE_URL}/api/v1/company/auth/change-password`,
    ME: `${API_BASE_URL}/api/v1/company/auth/me`,
    FORGOT_PASSWORD: `${API_BASE_URL}/api/v1/company/auth/forgot-password`,
    VERIFY_RESET_TOKEN: `${API_BASE_URL}/api/v1/company/auth/verify-reset-token`,
    RESET_PASSWORD: `${API_BASE_URL}/api/v1/company/auth/reset-password`,
    VERIFY_TOKEN: `${API_BASE_URL}/api/v1/company/auth/verify`,
    REFRESH: `${API_BASE_URL}/api/v1/company/auth/refresh`,
    LOGOUT: `${API_BASE_URL}/api/v1/company/auth/logout`,
  },
  COMPANY: {
    PROFILE: `${API_BASE_URL}/api/v1/company/profile`,
    OPERATIONS: `${API_BASE_URL}/api/v1/company/operations`,
    FLEET_STATUS: `${API_BASE_URL}/api/v1/company/fleet`,
    VEHICLES: `${API_BASE_URL}/api/v1/company/vehicles`,
  },
  DASHBOARD: {
    COUNTS: `${API_BASE_URL}/api/v1/company/badge-counts`,
    OVERVIEW: `${API_BASE_URL}/api/v1/company/dashboard/overview`,
    ANALYTICS: `${API_BASE_URL}/api/v1/company/dashboard/analytics`,
  },
  TRIP_REQUESTS: {
    BASE: `${API_BASE_URL}/api/v1/company/trip-requests`,
    ACTIVE_TRIPS: `${API_BASE_URL}/api/v1/company/trip-requests/active-trips`,
    BY_ID: (id: string) => `${API_BASE_URL}/api/v1/company/trip-requests/${id}`,
    OTP: (id: string) => `${API_BASE_URL}/api/v1/company/trip-requests/${id}/otp`,
    DRAFTS: `${API_BASE_URL}/api/v1/company/trip-requests/drafts`,
    DRAFT_BY_ID: (id: string) => `${API_BASE_URL}/api/v1/company/trip-requests/drafts/${id}`,
    SUBMIT_DRAFT: (id: string) => `${API_BASE_URL}/api/v1/company/trip-requests/drafts/${id}/submit`,
  },
  STATEMENTS: {
    BASE: `${API_BASE_URL}/api/v1/company/statements`,
    BY_ID: (id: string) => `${API_BASE_URL}/api/v1/company/statements/${id}`,
  },
  ANALYTICS: {
    SPENDING: (timeframe: string) =>
      `${API_BASE_URL}/api/v1/company/analytics/spending?timeframe=${encodeURIComponent(timeframe)}`,
  },
  RATE_CARD: {
    BASE: `${API_BASE_URL}/api/v1/company/rate-card`,
    ESTIMATE: (
      params:
        | number
        | { distanceKm: number }
        | { pickupLat: number; pickupLng: number; dropLat: number; dropLng: number }
    ) => {
      const search = new URLSearchParams();
      if (typeof params === 'number') {
        search.set('distanceKm', String(params));
      } else if ('distanceKm' in params) {
        search.set('distanceKm', String(params.distanceKm));
      } else {
        search.set('pickupLat', String(params.pickupLat));
        search.set('pickupLng', String(params.pickupLng));
        search.set('dropLat', String(params.dropLat));
        search.set('dropLng', String(params.dropLng));
      }
      return `${API_BASE_URL}/api/v1/company/rate-card/estimate?${search.toString()}`;
    },
    CREDIT_STATUS: `${API_BASE_URL}/api/v1/company/rate-card/credit-status`,
  },
  NOTIFICATIONS: {
    BASE: `${API_BASE_URL}/api/v1/company/notifications`,
    UNREAD: `${API_BASE_URL}/api/v1/company/notifications/unread`,
    MARK_READ: (id: string) =>
      `${API_BASE_URL}/api/v1/company/notifications/${encodeURIComponent(id)}/read`,
    MARK_ALL_READ: `${API_BASE_URL}/api/v1/company/notifications/mark-all-read`,
    DEVICE_TOKEN: `${API_BASE_URL}/api/v1/company/notifications/device-token`,
  },
  TRANSACTIONS: {
    BASE: `${API_BASE_URL}/api/v1/company/transactions`,
  },
  WORK_TYPE_TEMPLATES: `${API_BASE_URL}/api/v1/company/work-type-templates`,
} as const;

export default API_ENDPOINTS;
