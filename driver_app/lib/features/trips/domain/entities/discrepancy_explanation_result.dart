import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';

/// Result of `POST .../trips/:tripId/discrepancy-explanation`.
class DiscrepancyExplanationResult {
  const DiscrepancyExplanationResult({
    required this.tripId,
    required this.driverExplanation,
    this.payoutHoldStatus = TripPayoutHoldStatus.held,
  });

  final String tripId;
  final String driverExplanation;
  final TripPayoutHoldStatus payoutHoldStatus;
}
