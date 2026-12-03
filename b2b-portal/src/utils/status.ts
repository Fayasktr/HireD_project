import { ACTIVE_TRIP_STAGE, ORDER_STATUS } from '../constants/orderStatuses';

/**
 * Normalizes and checks if a trip or order status represents a driver-assigned or ongoing state.
 */
export function isDriverAssignedStatus(status?: string | null): boolean {
  if (!status) return false;
  const s = status.trim().toUpperCase().replace(/[\s-]/g, '_');
  return [
    ORDER_STATUS.DRIVER_ASSIGNED,
    'ASSIGNED',
    ORDER_STATUS.ONGOING,
    ACTIVE_TRIP_STAGE.IN_TRANSIT,
    'DRIVER_REACHED_PICKUP',
    'DRIVER_REACHED_DESTINATION',
    ORDER_STATUS.COMPLETED,
    'CLOSED',
  ].includes(s);
}
