import 'package:driver_app/features/trips/domain/entities/trip.dart';

/// Result of a successful OTP verification / trip close.
class CloseTripResult {
  const CloseTripResult({
    required this.trip,
    required this.walletCreditAmount,
  });

  final Trip trip;

  /// Amount credited — always from the API response.
  final double walletCreditAmount;
}
