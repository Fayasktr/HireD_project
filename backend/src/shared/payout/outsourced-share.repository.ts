import { Prisma } from '@prisma/client';
import { postTripEarning } from '@modules/financial-ledger/repositories/ledger-posting.repository';

export async function lockOutsourcedTrip(tx: Prisma.TransactionClient, tripId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "trips" WHERE "id" = ${tripId}::uuid FOR UPDATE`;
}

export async function hasUnapprovedOutsourcedShare(tx: Prisma.TransactionClient, tripId: string): Promise<boolean> {
  const proposal = await tx.approvalRequest.findFirst({
    where: { requestType: 'OUTSOURCED_PAYOUT', targetType: 'TRIP', targetId: tripId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { status: true },
  });
  return Boolean(proposal && proposal.status !== 'APPROVED');
}

export async function creditEligibleOutsourcedShare(
  tx: Prisma.TransactionClient,
  tripId: string,
  now: Date,
  postEarning: typeof postTripEarning = postTripEarning,
): Promise<void> {
  const trip = await tx.trip.findUnique({
    where: { id: tripId },
    select: {
      id: true, driverId: true, status: true, isBackdated: true, backdatedApprovedById: true,
      closure: { select: { outcome: true } },
      driver: { select: { driverType: true } },
      payoutSnapshot: { select: { outsourcedAmount: true } },
      commercial: { select: { payoutBatchId: true, payoutStatus: true, payoutCreditedAt: true } },
      odometerVerification: { select: { isDiscrepancyHeld: true, resolvedAt: true } },
    },
  });
  if (!trip || trip.driver.driverType !== 'OUTSOURCED' || trip.status !== 'CLOSED' ||
      !['COMPLETED', 'CLOSED_BY_ADMIN'].includes(trip.closure?.outcome ?? '') ||
      (trip.isBackdated && !trip.backdatedApprovedById) ||
      trip.odometerVerification?.isDiscrepancyHeld ||
      trip.commercial?.payoutBatchId || trip.commercial?.payoutCreditedAt ||
      (trip.commercial?.payoutStatus === 'DECIDED_BY_ADMIN' && !trip.odometerVerification?.resolvedAt) ||
      await hasUnapprovedOutsourcedShare(tx, tripId)) return;

  const amount = trip.payoutSnapshot?.outsourcedAmount;
  if (!amount?.greaterThan(0)) return;

  if (!postEarning) {
    throw new Error('Trip earning poster is not registered');
  }
  await postEarning(tx, trip, amount, now);
  await tx.tripCommercial.update({
    where: { tripId },
    data: { walletCreditAmount: amount, payoutStatus: 'CREDITED', payoutHoldStatus: 'APPROVED', payoutCreditedAt: now },
  });
  await tx.tripPayoutSnapshot.update({
    where: { tripId },
    data: { isHeldForReview: false, holdReason: null },
  });
}
