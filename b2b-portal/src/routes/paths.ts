/**
 * Centralized Route Path Constants
 * Eliminates magic strings across the HireD B2B Portal application.
 */
export const ROUTES = {
  ROOT: '/',
  LOGIN: '/login',
  SETUP_PASSWORD: '/setup-password',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  DASHBOARD: '/dashboard',
  ACTIVE_TRIPS: '/active-trips',
  BOOK_DRIVER: '/book-driver',
  MY_REQUESTS: '/requests',
  VEHICLES: '/vehicles',
  INVOICES: '/invoices',
  RATE_CARD: '/rate-card',
  TRIP_HISTORY: '/trip-history',
  PROFILE: '/profile',
  NOT_FOUND: '/404',
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
