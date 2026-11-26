import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/close_trip_payout_display.dart';
import 'package:flutter_test/flutter_test.dart';

Trip _trip({TripPayoutHoldStatus hold = TripPayoutHoldStatus.none}) {
  return Trip(
    id: 't1',
    code: 'HD-1',
    driverId: 'd1',
    status: TripStatus.closed,
    scheduledAt: DateTime.utc(2026, 11, 24),
    pickup: const TripLocation(latitude: 1, longitude: 2),
    destination: const TripLocation(latitude: 3, longitude: 4),
    walletCreditAmount: 500,
    payoutHoldStatus: hold,
  );
}

void main() {
  group('CloseTripPayoutDisplay', () {
    test('zeros credited amount when payout is held after VC leg discrepancy', () {
      final display = CloseTripPayoutDisplay.fromClose(
        CloseTripResult(
          trip: _trip(hold: TripPayoutHoldStatus.held),
          walletCreditAmount: 500,
          newWalletBalance: 4105,
          payoutHoldStatus: TripPayoutHoldStatus.held,
          explanationRequired: false,
        ),
      );

      expect(display.isHeld, isTrue);
      expect(display.creditedAmount, 0);
      expect(display.newWalletBalance, isNull);
    });

    test('keeps credited amount when payout is clean', () {
      final display = CloseTripPayoutDisplay.fromClose(
        CloseTripResult(
          trip: _trip(),
          walletCreditAmount: 500,
          newWalletBalance: 4105,
          payoutHoldStatus: TripPayoutHoldStatus.none,
        ),
      );

      expect(display.isHeld, isFalse);
      expect(display.creditedAmount, 500);
      expect(display.newWalletBalance, 4105);
    });
  });
}
