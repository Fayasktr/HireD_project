import { BadRequestError } from '../../../shared/errors/app.error.js';
import { CompanyTripRequestEntity, OrderStatus } from '../types/company-trip-requests.types.js';

type TripLike = { status: string } | null | undefined;

/** Status / assignment gates for draft and submitted trip-request mutations. */
export class TripRequestMutationPolicy {
  assertIsDraft(entity: CompanyTripRequestEntity, message: string): void {
    if (entity.status !== OrderStatus.DRAFT) {
      throw new BadRequestError(message);
    }
  }

  assertCanModifySubmitted(entity: CompanyTripRequestEntity): void {
    if (entity.status === OrderStatus.DRAFT) {
      throw new BadRequestError('Draft trip requests must be updated via /drafts/:id');
    }
    if (entity.status === OrderStatus.CANCELLED) {
      throw new BadRequestError('Cancelled trip requests cannot be modified.');
    }
    if (entity.status === OrderStatus.REJECTED) {
      throw new BadRequestError('Rejected trip requests cannot be modified.');
    }
    if (entity.assignment !== null) {
      throw new BadRequestError('Cannot modify a trip request that has already been assigned to a driver.');
    }
    if (entity.status === OrderStatus.DRIVER_ASSIGNED || entity.status === OrderStatus.ONGOING) {
      throw new BadRequestError('Cannot modify a trip request that is assigned to a driver or ongoing.');
    }
    if (entity.status === OrderStatus.ACCEPTED) {
      throw new BadRequestError('Cannot modify a trip request that has already been accepted.');
    }
  }

  assertCanCancelSubmitted(entity: CompanyTripRequestEntity): void {
    if (entity.status === OrderStatus.DRAFT) {
      throw new BadRequestError('Draft trip requests must be deleted via /drafts/:id');
    }
    if (entity.status === OrderStatus.CANCELLED) {
      throw new BadRequestError('Trip request has already been cancelled.');
    }
    if (entity.status === OrderStatus.REJECTED) {
      throw new BadRequestError('Cannot cancel a trip request that has been rejected.');
    }
    if (entity.assignment !== null) {
      throw new BadRequestError('Cannot cancel a trip request that has already been assigned to a driver.');
    }
    if (entity.status === OrderStatus.DRIVER_ASSIGNED || entity.status === OrderStatus.ONGOING) {
      throw new BadRequestError('Cannot cancel a trip request that is assigned to a driver or ongoing.');
    }
    if (entity.status === OrderStatus.ACCEPTED) {
      throw new BadRequestError('Cannot cancel a trip request that has already been accepted.');
    }
  }

  assertDeliveryOtpAvailable(orderStatus: OrderStatus, trip: TripLike): void {
    if (
      orderStatus === OrderStatus.DRAFT ||
      orderStatus === OrderStatus.RECEIVED ||
      orderStatus === OrderStatus.REJECTED ||
      orderStatus === OrderStatus.HELD_FOR_CREDIT_APPROVAL
    ) {
      throw new BadRequestError('Delivery OTP is generated only after order acceptance');
    }

    if (
      orderStatus === OrderStatus.CANCELLED ||
      (trip && (trip.status === 'CLOSED' || trip.status === 'CANCELLED'))
    ) {
      throw new BadRequestError('Order is already concluded');
    }
  }

  assertCanCancelOrder(orderStatus: OrderStatus, trip: TripLike): void {
    if (
      orderStatus === OrderStatus.CANCELLED ||
      orderStatus === OrderStatus.REJECTED ||
      (trip && (trip.status === 'CLOSED' || trip.status === 'CANCELLED'))
    ) {
      throw new BadRequestError('Order cannot be cancelled in its current state');
    }
  }

  cancellationFeeForTrip(trip: TripLike): number {
    if (trip && trip.status === 'ONGOING') {
      return 250.0;
    }
    return 0.0;
  }
}

export const tripRequestMutationPolicy = new TripRequestMutationPolicy();
