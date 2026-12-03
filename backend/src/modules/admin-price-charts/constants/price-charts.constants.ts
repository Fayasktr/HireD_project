export const PRICE_CHARTS_MESSAGES = {
  CLIENT_CHART_RETRIEVED: 'Client price chart retrieved successfully.',
  CLIENT_CHART_SAVED: 'Price chart saved successfully.',
  DRIVER_CHART_RETRIEVED: 'Driver payout chart retrieved successfully.',
  DRIVER_CHART_SAVED: 'Driver payout chart saved successfully.',
  COMPANY_CREDIT_RETRIEVED: 'Company credit status retrieved successfully.',
  CREDIT_LIMIT_UPDATED: 'Company credit limit updated successfully.',
  OWN_CHART_RETRIEVED: 'Price chart retrieved successfully.',
  TRIP_FARE_ESTIMATED: 'Trip fare estimated successfully.',
  OWN_CREDIT_RETRIEVED: 'Credit status retrieved successfully.',
  OUTSOURCED_SHARE_UPDATED: 'Outsourced driver share updated successfully.',
  STAFF_EVIDENCE_RECORDED: 'Staff trip evidence recorded successfully.',
} as const;

export const PRICE_CHARTS_ERRORS = {
  NO_ACTIVE_CHART: 'No active price chart found',
  DISTANCE_OR_COORDS_REQUIRED: 'Either distanceKm or all route coordinates are required',
  NO_ACTIVE_DRIVER_CHART: 'Cannot compute payout: No active driver payout chart configured',
  NO_MATCHING_DRIVER_BAND: (distanceKm: number) =>
    `Distance ${distanceKm} km does not match any configured driver payout band`,
  NO_MATCHING_CLIENT_BAND: (distanceKm: number) =>
    `Distance ${distanceKm} km does not match any configured rate card band`,
  CREDIT_LIMIT_RANGE: 'Credit limit must be between ₹0 and ₹1,00,00,00,000',
  TRIP_REGION_FORBIDDEN: 'You do not have access to this trip’s pickup region.',
  OUTSOURCED_DRIVER_ONLY: 'Outsourced share can only be set for trips assigned to OUTSOURCED drivers',
  OUTSOURCED_SHARE_FORBIDDEN: 'You do not have permission to set outsourced shares.',
  OUTSOURCED_SHARE_INELIGIBLE: 'This trip is no longer eligible for an outsourced share change.',
  OUTSOURCED_SHARE_PENDING: 'This trip already has a pending outsourced share proposal.',
  OUTSOURCED_SHARE_REASON_REQUIRED: 'Provide a reason for changing the outsourced share.',
} as const;
