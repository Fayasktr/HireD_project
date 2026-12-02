import { ORDER_STATUS } from '@/constants/orderStatuses';
import type { TransportationRequestItem } from './myRequestsTypes';

/**
 * Domain policies for Transportation Request lifecycle states.
 * Follows SOLID Principles:
 * - Single Responsibility Principle (SRP): Encapsulates business rules for request states,
 *   editability, and cancellation in a single place.
 * - Open/Closed Principle (OCP): State rules can be extended without modifying presentation components.
 * - Liskov Substitution Principle (LSP): Operates predictably on any TransportationRequestItem contract.
 */

/**
 * Normalizes any status string (including legacy aliases or raw API values) to the canonical backend status.
 */
export function normalizeTripStatus(status?: string, rawApiStatus?: string): string {
  const normRaw = (rawApiStatus || '').toUpperCase();
  if (normRaw) {
    if (normRaw === 'PENDING' || normRaw === 'PENDING_REVIEW') return ORDER_STATUS.RECEIVED;
    return normRaw;
  }
  const normStatus = (status || '').toUpperCase();
  if (normStatus === 'PENDING' || normStatus === 'PENDING_REVIEW') return ORDER_STATUS.RECEIVED;
  return normStatus;
}

/**
 * Checks if a given status string indicates a 'RECEIVED' state.
 */
export function isReceivedStatus(status?: string, rawApiStatus?: string): boolean {
  const norm = normalizeTripStatus(status, rawApiStatus);
  return norm === ORDER_STATUS.RECEIVED || norm === ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL;
}

/**
 * Checks if a given status string indicates an accepted / driver assigned / ongoing order state.
 */
export function isAcceptedStatus(status?: string, rawApiStatus?: string): boolean {
  const norm = normalizeTripStatus(status, rawApiStatus);
  return (
    norm === ORDER_STATUS.ACCEPTED ||
    norm === 'IN_PROGRESS' ||
    norm === ORDER_STATUS.DRIVER_ASSIGNED ||
    norm === ORDER_STATUS.ONGOING ||
    norm === ORDER_STATUS.COMPLETED
  );
}

/**
 * Determines whether the "Show Details" action should be displayed.
 * Permitted for:
 * - RECEIVED
 * - ACCEPTED
 * - DRIVER_ASSIGNED
 * - COMPLETED
 * - REJECTED
 * - CANCELLED
 */
export function canShowDetails(status?: string, rawApiStatus?: string): boolean {
  const norm = normalizeTripStatus(status, rawApiStatus);
  return (
    norm === 'RECEIVED' ||
    norm === 'HELD_FOR_CREDIT_APPROVAL' ||
    norm === 'ACCEPTED' ||
    norm === 'DRIVER_ASSIGNED' ||
    norm === 'COMPLETED' ||
    norm === 'REJECTED' ||
    norm === 'CANCELLED'
  );
}

/**
 * Determines whether a transportation request is eligible for editing.
 * Permitted ONLY for:
 * - RECEIVED
 * - HELD_FOR_CREDIT_APPROVAL
 * - ACCEPTED
 */
export function canEditRequest(request?: TransportationRequestItem | null): boolean {
  if (!request) return false;
  const norm = normalizeTripStatus(request.status, request.rawApiData?.status);
  return norm === 'RECEIVED' || norm === 'HELD_FOR_CREDIT_APPROVAL' || norm === 'ACCEPTED';
}

/**
 * Determines whether a transportation request can be cancelled by the corporate user.
 * Permitted ONLY for:
 * - RECEIVED
 * - HELD_FOR_CREDIT_APPROVAL
 * - ACCEPTED
 */
export function canCancelRequest(request?: TransportationRequestItem | null): boolean {
  if (!request) return false;
  const norm = normalizeTripStatus(request.status, request.rawApiData?.status);
  return norm === 'RECEIVED' || norm === 'HELD_FOR_CREDIT_APPROVAL' || norm === 'ACCEPTED';
}

/**
 * Determines whether the "Track Trip" action should be displayed.
 * Permitted ONLY when: trip.status === "ONGOING"
 */
export function canTrackTrip(status?: string, rawApiStatus?: string): boolean {
  const norm = normalizeTripStatus(status, rawApiStatus);
  return norm === 'ONGOING';
}

/**
 * Determines whether an unaccepted submitted trip request can be deleted.
 * Alias for canCancelRequest.
 */
export function canDeleteRequest(request?: TransportationRequestItem | null): boolean {
  return canCancelRequest(request);
}
