import { API_PREFIX } from '@/Features/Auth/Api/Endpoints'

export const PROFILE_ENDPOINTS = {
  LOCATIONS: `${API_PREFIX}/admin/locations`,
  LOCATION: (id: string) => `${API_PREFIX}/admin/locations/${id}`,
  CONTACT: `${API_PREFIX}/support`,
  ADMIN_CONTACT: `${API_PREFIX}/admin/support-contact`,
  LEGACY_CONTACT: `${API_PREFIX}/admin/system-config/contact`,
} as const
