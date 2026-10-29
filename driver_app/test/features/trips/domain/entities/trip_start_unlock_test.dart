import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('Trip start unlock buffer', () {
    final scheduledAt = DateTime.utc(2026, 10, 12, 10, 0);

    test('should keep Start locked more than 1 hour before scheduledAt', () {
      final trip = sampleTrip(scheduledAt: scheduledAt);
      final now = scheduledAt.subtract(const Duration(hours: 1, minutes: 1));

      expect(trip.isStartLockedAt(now), isTrue);
    });

    test('should unlock Start exactly 1 hour before scheduledAt', () {
      final trip = sampleTrip(scheduledAt: scheduledAt);
      final now = scheduledAt.subtract(const Duration(hours: 1));

      expect(trip.isStartLockedAt(now), isFalse);
    });

    test('should keep Start unlocked after scheduledAt', () {
      final trip = sampleTrip(scheduledAt: scheduledAt);
      final now = scheduledAt.add(const Duration(minutes: 5));

      expect(trip.isStartLockedAt(now), isFalse);
    });

    test('should expose startUnlockAt as scheduledAt minus 1 hour', () {
      final trip = sampleTrip(scheduledAt: scheduledAt);

      expect(
        trip.startUnlockAt,
        DateTime.utc(2026, 10, 12, 9, 0),
      );
      expect(Trip.startUnlockBuffer, const Duration(hours: 1));
    });
  });

  group('Trip canRaisePreTripConcern', () {
    test('should allow pre-trip concern while Assigned even if start locked',
        () {
      final trip = sampleTrip(
        status: TripStatus.assigned,
        scheduledAt: DateTime.now().toUtc().add(const Duration(days: 2)),
      );

      expect(trip.startLocked, isTrue);
      expect(trip.canRaisePreTripConcern, isTrue);
    });

    test('should block pre-trip concern after trip has started', () {
      final trip = sampleTrip(status: TripStatus.ongoing);

      expect(trip.canRaisePreTripConcern, isFalse);
    });

    test('should block pre-trip concern while a concern is pending', () {
      final trip = sampleTrip(concernPending: true);

      expect(trip.canRaisePreTripConcern, isFalse);
    });
  });
}
