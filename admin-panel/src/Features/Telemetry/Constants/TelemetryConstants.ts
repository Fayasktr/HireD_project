export const TELEMETRY_DELAY_SEVERITY = {
  ON_TIME: 'ON_TIME',
  DELAYED: 'DELAYED',
  CRITICAL: 'CRITICAL',
} as const

export type DelaySeverity =
  (typeof TELEMETRY_DELAY_SEVERITY)[keyof typeof TELEMETRY_DELAY_SEVERITY]

export const DELAY_STATUS_FILTER = {
  ALL: 'ALL',
  ...TELEMETRY_DELAY_SEVERITY,
} as const

export type DelayStatusFilter =
  (typeof DELAY_STATUS_FILTER)[keyof typeof DELAY_STATUS_FILTER]
