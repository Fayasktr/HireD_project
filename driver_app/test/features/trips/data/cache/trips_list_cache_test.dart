import 'package:driver_app/features/trips/data/cache/trips_list_cache.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('TripsListCache.isDutyTripForToday', () {
    test('keeps trips flagged isToday', () {
      expect(
        TripsListCache.isDutyTripForToday({
          'isToday': true,
          'status': 'assigned',
          'scheduledAt': '2026-11-01T10:00:00.000Z',
        }),
        isTrue,
      );
    });

    test('keeps ongoing trips even when isToday is false', () {
      expect(
        TripsListCache.isDutyTripForToday({
          'isToday': false,
          'status': 'ongoing',
          'scheduledAt': '2026-11-01T10:00:00.000Z',
        }),
        isTrue,
      );
    });

    test('keeps assigned trips scheduled on the local calendar day', () {
      final now = DateTime.now();
      final scheduledLocal = DateTime(now.year, now.month, now.day, 9)
          .toUtc()
          .toIso8601String();

      expect(
        TripsListCache.isDutyTripForToday({
          'isToday': false,
          'status': 'assigned',
          'scheduledAt': scheduledLocal,
        }),
        isTrue,
      );
    });

    test('drops closed historical trips', () {
      expect(
        TripsListCache.isDutyTripForToday({
          'isToday': false,
          'status': 'closed',
          'scheduledAt': '2026-01-01T10:00:00.000Z',
        }),
        isFalse,
      );
    });

    test('drops assigned trips scheduled on another day', () {
      expect(
        TripsListCache.isDutyTripForToday({
          'isToday': false,
          'status': 'assigned',
          'scheduledAt': '2020-01-01T10:00:00.000Z',
        }),
        isFalse,
      );
    });
  });
}
