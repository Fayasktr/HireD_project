import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';

/// Amounts shown as "credited" after close — zero while payout is held.
class CloseTripPayoutDisplay {
  const CloseTripPayoutDisplay({
    required this.creditedAmount,
    required this.newWalletBalance,
    required this.isHeld,
  });

  final double creditedAmount;
  final double? newWalletBalance;
  final bool isHeld;

  factory CloseTripPayoutDisplay.fromClose(CloseTripResult close) {
    final held = close.payoutHoldStatus == TripPayoutHoldStatus.held ||
        close.explanationRequired ||
        close.trip.payoutHoldStatus == TripPayoutHoldStatus.held;
    return CloseTripPayoutDisplay(
      creditedAmount: held ? 0 : close.walletCreditAmount,
      newWalletBalance: held ? null : close.newWalletBalance,
      isHeld: held,
    );
  }
}
