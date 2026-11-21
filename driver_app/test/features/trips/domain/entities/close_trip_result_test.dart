import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  test('defaults explanationRequired to false for clean close', () {
    final result = CloseTripResult(
      trip: sampleTrip(status: TripStatus.closed),
      walletCreditAmount: 855,
    );

    expect(result.explanationRequired, isFalse);
    expect(result.payoutHoldStatus, TripPayoutHoldStatus.none);
  });

  test('flagged close carries explanationRequired and hold status', () {
    final result = CloseTripResult(
      trip: sampleTrip(status: TripStatus.closed),
      walletCreditAmount: 855,
      payoutHoldStatus: TripPayoutHoldStatus.held,
      explanationRequired: true,
      odometerDistanceKm: 45,
      gpsDistanceKm: 35.1,
      discrepancyPercent: 25.66,
    );

    expect(result.explanationRequired, isTrue);
    expect(result.payoutHoldStatus, TripPayoutHoldStatus.held);
    expect(result.odometerDistanceKm, 45);
    expect(result.gpsDistanceKm, 35.1);
    expect(result.discrepancyPercent, 25.66);
  });

  test('TripPayoutHoldStatus maps PENDING_REVIEW from API', () {
    expect(
      TripPayoutHoldStatus.fromApi('PENDING_REVIEW'),
      TripPayoutHoldStatus.held,
    );
    expect(TripPayoutHoldStatus.held.apiValue, 'PENDING_REVIEW');
  });
}
