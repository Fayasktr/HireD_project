export const ADMIN_ORDERS_MESSAGES = {
  BACKDATED_APPROVED: 'Offline trip verified and approved successfully',
  BACKDATED_REJECTED: 'Offline trip rejected successfully',
  PRE_START_UPDATED: 'Trip updated successfully before start',
  TRIP_AMOUNT_UPDATED: 'Trip amount updated successfully',
  BACKDATED_CREATED: 'Offline trip created and queued for second-admin review',
  PENDING_BACKDATED_RETRIEVED: 'Pending offline trip reviews retrieved successfully',
  ATTEMPT_TREE_RETRIEVED: 'Order execution attempt tree retrieved successfully.',
  RECOVERY_TREE_RETRIEVED: 'Order recovery lifecycle tree retrieved successfully.',
  OTP_REGENERATED: 'Delivery OTP regenerated and synchronized successfully.',
  OTP_LOCKOUT_OVERRIDDEN: 'OTP lockout overridden successfully after consignee phone verification.',
  PAYROLL_FROZEN: 'Order payroll amount and revenue snapshot frozen successfully.',
  SPLIT_PAYOUT_ALLOCATED: 'Multi-driver split payout pool allocated successfully.',
  CREDIT_HOLD_DECIDED: 'Order credit hold decision recorded successfully.',
} as const;

export const ADMIN_ORDERS_ERRORS = {
  PICKUP_REGION_REQUIRED: 'Select a pickup region for this trip.',
  OPERATIONS_CANNOT_SET_TRIP_AMOUNT: 'Operations cannot set the trip amount.',
  ORDER_NOT_FOUND: 'Order not found',
  TRIP_NOT_FOUND: 'Trip not found',
  TRIP_REGION_FORBIDDEN: 'You do not have access to this trip region.',
} as const;
