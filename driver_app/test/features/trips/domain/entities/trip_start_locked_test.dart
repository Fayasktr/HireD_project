import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('Trip.startLocked', () {
    test('trusts API true even when schedule buffer would unlock', () {
      final trip = sampleTrip(
        startLockedFromApi: true,
        scheduledAt: DateTime.now().toUtc().subtract(const Duration(hours: 2)),
      );
      expect(trip.startLocked, isTrue);
    });

    test('trusts API false even when schedule buffer would lock', () {
      final trip = sampleTrip(
        startLockedFromApi: false,
        scheduledAt: DateTime.now().toUtc().add(const Duration(hours: 5)),
      );
      expect(trip.startLocked, isFalse);
    });

    test('falls back to schedule buffer when API omits startLocked', () {
      final locked = sampleTrip(
        startLockedFromApi: null,
        scheduledAt: DateTime.now().toUtc().add(const Duration(hours: 5)),
      );
      expect(locked.startLocked, isTrue);

      final unlocked = sampleTrip(
        startLockedFromApi: null,
        scheduledAt:
            DateTime.now().toUtc().subtract(const Duration(minutes: 5)),
      );
      expect(unlocked.startLocked, isFalse);
    });
  });
}
