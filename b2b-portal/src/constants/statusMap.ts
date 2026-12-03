import type { StatusVariant } from '../components/dashboard/shared/DashboardPrimitives';
import { ORDER_STATUS } from './orderStatuses';

/**
 * Maps authoritative Prisma OrderStatus enum values to StatusBadge variants and human labels.
 */
export const STATUS_MAP: Record<string, { variant: StatusVariant; label: string }> = {
  // Authoritative Prisma OrderStatus enums
  [ORDER_STATUS.DRAFT]: { variant: 'pending', label: 'Draft' },
  [ORDER_STATUS.RECEIVED]: { variant: 'received', label: 'Received' },
  [ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL]: { variant: 'pending', label: 'Credit Hold' },
  [ORDER_STATUS.ACCEPTED]: { variant: 'accepted', label: 'Accepted' },
  [ORDER_STATUS.DRIVER_ASSIGNED]: { variant: 'assigned', label: 'Driver Assigned' },
  [ORDER_STATUS.ONGOING]: { variant: 'in-transit', label: 'In Transit' },
  [ORDER_STATUS.REJECTED]: { variant: 'cancelled', label: 'Rejected' },
  [ORDER_STATUS.CANCELLED]: { variant: 'cancelled', label: 'Cancelled' },
  [ORDER_STATUS.COMPLETED]: { variant: 'completed', label: 'Completed' },
  PENDING_REVIEW: { variant: 'pending', label: 'Under Review' },

  // Title-case aliases for resilient legacy/mock fallback support
  Received: { variant: 'received', label: 'Received' },
  Accepted: { variant: 'accepted', label: 'Accepted' },
  Pending: { variant: 'pending', label: 'Pending' },
  Cancelled: { variant: 'cancelled', label: 'Cancelled' },
  Ongoing: { variant: 'in-transit', label: 'In Transit' },
  Completed: { variant: 'completed', label: 'Completed' },
};
