/**
 * Normalizes and checks if a trip or order status represents a driver-assigned or ongoing state.
 */
export function isDriverAssignedStatus(status?: string | null): boolean {
  if (!status) return false;
  const s = status.trim().toUpperCase().replace(/[\s-]/g, '_');
  return [
    'DRIVER_ASSIGNED',
    'ASSIGNED',
    'ONGOING',
    'IN_TRANSIT',
    'DRIVER_REACHED_PICKUP',
    'DRIVER_REACHED_DESTINATION',
    'COMPLETED',
    'CLOSED',
  ].includes(s);
}
