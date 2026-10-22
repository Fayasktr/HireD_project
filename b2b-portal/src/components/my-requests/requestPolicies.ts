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
 * Checks if a given status string indicates a 'RECEIVED' / 'PENDING_REVIEW' state.
 */
export function isReceivedStatus(status?: string, rawApiStatus?: string): boolean {
  const normStatus = (status || '').toUpperCase();
  const normRaw = (rawApiStatus || '').toUpperCase();

  return (
    normStatus === 'RECEIVED' ||
    normStatus === 'PENDING_REVIEW' ||
    normRaw === 'RECEIVED'
  );
}

/**
 * Determines whether a transportation request is eligible for editing.
 * Rule: Only requests with status 'RECEIVED' (or mapped 'PENDING_REVIEW') can be edited.
 */
export function canEditRequest(request?: TransportationRequestItem | null): boolean {
  if (!request) return false;
  return isReceivedStatus(request.status, request.rawApiData?.status);
}

/**
 * Determines whether a transportation request can be cancelled by the corporate user.
 * Rule: Requests in 'RECEIVED' state can be cancelled.
 */
export function canCancelRequest(request?: TransportationRequestItem | null): boolean {
  if (!request) return false;
  return isReceivedStatus(request.status, request.rawApiData?.status);
}

/**
 * Determines whether an unaccepted submitted trip request can be deleted.
 * Rule: Only submitted requests with status 'RECEIVED' can be deleted.
 * Cannot be deleted once accepted, assigned to an active trip, or in draft state.
 */
export function canDeleteRequest(request?: TransportationRequestItem | null): boolean {
  if (!request) return false;
  return isReceivedStatus(request.status, request.rawApiData?.status);
}
