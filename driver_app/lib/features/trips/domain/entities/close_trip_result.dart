import 'package:driver_app/features/trips/domain/entities/trip.dart';

/// Result of a successful OTP verification / trip close.
class CloseTripResult {
  const CloseTripResult({
    required this.trip,
    required this.walletCreditAmount,
    this.newWalletBalance,
    this.durationLabel,
  });

  final Trip trip;

  /// Amount credited — always from the API response.
  final double walletCreditAmount;

  /// Updated wallet balance after credit (from API when available).
  final double? newWalletBalance;

  /// Human-readable trip duration from API when available.
  final String? durationLabel;
}
