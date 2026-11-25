import type { StatusVariant } from '../components/dashboard/shared/DashboardPrimitives';
import { MOCK_RECENT_REQUESTS } from '../components/dashboard/__fixtures__/dashboardTestData';

/**
 * Retained for backwards-compatible test imports.
 * Production components must receive live records via props.
 */
export const RECENT_REQUESTS = MOCK_RECENT_REQUESTS;

/**
 * Maps authoritative Prisma OrderStatus enum values to StatusBadge variants and human labels.
 */
export const STATUS_MAP: Record<string, { variant: StatusVariant; label: string }> = {
  // Authoritative Prisma OrderStatus enums
  DRAFT: { variant: 'pending', label: 'Draft' },
  RECEIVED: { variant: 'received', label: 'Received' },
  HELD_FOR_CREDIT_APPROVAL: { variant: 'pending', label: 'Credit Hold' },
  ACCEPTED: { variant: 'accepted', label: 'Accepted' },
  DRIVER_ASSIGNED: { variant: 'assigned', label: 'Driver Assigned' },
  ONGOING: { variant: 'in-transit', label: 'In Transit' },
  REJECTED: { variant: 'cancelled', label: 'Rejected' },
  CANCELLED: { variant: 'cancelled', label: 'Cancelled' },
  COMPLETED: { variant: 'completed', label: 'Completed' },
  PENDING_REVIEW: { variant: 'pending', label: 'Under Review' },

  // Title-case aliases for resilient legacy/mock fallback support
  Received: { variant: 'received', label: 'Received' },
  Accepted: { variant: 'accepted', label: 'Accepted' },
  Pending: { variant: 'pending', label: 'Pending' },
  Cancelled: { variant: 'cancelled', label: 'Cancelled' },
  Ongoing: { variant: 'in-transit', label: 'In Transit' },
  Completed: { variant: 'completed', label: 'Completed' },
};
