/** Canonical OrderStatus values matching backend Prisma OrderStatus enum. */
export const ORDER_STATUS = {
  DRAFT: 'DRAFT',
  RECEIVED: 'RECEIVED',
  ACCEPTED: 'ACCEPTED',
  DRIVER_ASSIGNED: 'DRIVER_ASSIGNED',
  ONGOING: 'ONGOING',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
  HELD_FOR_CREDIT_APPROVAL: 'HELD_FOR_CREDIT_APPROVAL',
} as const;

export type CanonicalOrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

/** Company-visible StatementStatus values matching backend Prisma StatementStatus. */
export const COMPANY_STATEMENT_STATUS = {
  PUBLISHED: 'PUBLISHED',
  PAID: 'PAID',
} as const;

export type CompanyStatementStatusValue =
  (typeof COMPANY_STATEMENT_STATUS)[keyof typeof COMPANY_STATEMENT_STATUS];

/** Active trip UI display stages. */
export const ACTIVE_TRIP_STAGE = {
  IN_TRANSIT: 'IN_TRANSIT',
  DRIVER_ARRIVING: 'DRIVER_ARRIVING',
  DISPATCHED: 'DISPATCHED',
  COMPLETED: 'COMPLETED',
} as const;

export type ActiveTripStage = (typeof ACTIVE_TRIP_STAGE)[keyof typeof ACTIVE_TRIP_STAGE];

/** Client pricing modes matching backend Prisma ClientPricingMode enum. */
export const CLIENT_PRICING_MODES = ['EXCESS_KM', 'PROGRESSIVE', 'TOTAL_KM'] as const;
export type ClientPricingModeValue = (typeof CLIENT_PRICING_MODES)[number];
