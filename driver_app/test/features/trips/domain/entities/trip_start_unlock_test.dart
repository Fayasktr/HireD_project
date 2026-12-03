import 'package:driver_app/features/trips/domain/entities/trip.dart';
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
}
