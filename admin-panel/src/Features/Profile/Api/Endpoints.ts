import { API_PREFIX } from '@/Features/Auth/Api/Endpoints'

export const PROFILE_ENDPOINTS = {
  // Official Staff Profile API Endpoints
  PROFILE: `${API_PREFIX}/staff/profile`,
  ZONES: `${API_PREFIX}/staff/profile/zones`,
  ZONE_STATUS: (zoneId: string) => `${API_PREFIX}/staff/profile/zones/${zoneId}/status`,
  CONTACT: `${API_PREFIX}/staff/profile/contact`,

  // Legacy / fallback endpoints
  LOCATIONS: `${API_PREFIX}/staff/profile/zones`,
  LOCATION: (id: string) => `${API_PREFIX}/staff/profile/zones/${id}/status`,
  ADMIN_CONTACT: `${API_PREFIX}/staff/profile/contact`,
  LEGACY_CONTACT: `${API_PREFIX}/staff/support-contact`,
} as const
