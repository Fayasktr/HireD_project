export const ZONE_STATUS = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const

export type ZoneStatus = (typeof ZONE_STATUS)[keyof typeof ZONE_STATUS]
export type LocationStatus = ZoneStatus
