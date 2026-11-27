import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';

/// Result of a successful OTP verification / trip close.
class CloseTripResult {
  const CloseTripResult({
    required this.trip,
    required this.walletCreditAmount,
    this.newWalletBalance,
    this.durationLabel,
    this.payoutHoldStatus = TripPayoutHoldStatus.apiDefault,
    this.explanationRequired = false,
    this.odometerDistanceKm,
    this.gpsDistanceKm,
    this.discrepancyPercent,
  });

  final Trip trip;

  /// Amount credited — always from the API response.
  final double walletCreditAmount;

  /// Updated wallet balance after credit (from API when available).
  final double? newWalletBalance;

  /// Human-readable trip duration from API when available.
  final String? durationLabel;

  /// Hold state when discrepancy / ops review applies.
  final TripPayoutHoldStatus payoutHoldStatus;

  /// When true, driver must submit Step 2 `discrepancy-explanation`.
  final bool explanationRequired;

  final double? odometerDistanceKm;
  final double? gpsDistanceKm;
  final double? discrepancyPercent;
}
