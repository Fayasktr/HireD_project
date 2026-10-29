import { API_PREFIX } from '@/Features/Auth/Api/Endpoints'

export const PROFILE_ENDPOINTS = {
  // Official Admin Profile API Endpoints
  PROFILE: `${API_PREFIX}/admin/profile`,
  ZONES: `${API_PREFIX}/admin/profile/zones`,
  ZONE_STATUS: (zoneId: string) => `${API_PREFIX}/admin/profile/zones/${zoneId}/status`,
  CONTACT: `${API_PREFIX}/admin/profile/contact`,

  // Legacy / fallback endpoints
  LOCATIONS: `${API_PREFIX}/admin/profile/zones`,
  LOCATION: (id: string) => `${API_PREFIX}/admin/profile/zones/${id}/status`,
  ADMIN_CONTACT: `${API_PREFIX}/admin/profile/contact`,
  LEGACY_CONTACT: `${API_PREFIX}/admin/system-config/contact`,
} as const
