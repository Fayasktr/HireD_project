import 'package:driver_app/features/history/presentation/view_models/history_date_group.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fixtures.dart';

void main() {
  group('HistoryDateGroup.group', () {
    test('should sort groups by endedAt day descending', () {
      final older = historyTrip(
        id: 'a',
        endedAt: DateTime(2026, 10, 1, 12),
      );
      final newer = historyTrip(
        id: 'b',
        endedAt: DateTime(2026, 10, 3, 12),
      );

      final groups = HistoryDateGroup.group(
        [older, newer],
        now: DateTime(2026, 10, 3, 15),
      );

      expect(groups.length, 2);
      expect(groups.first.trips.single.id, 'b');
      expect(groups.last.trips.single.id, 'a');
    });

    test('should label today and yesterday in local calendar terms', () {
      final now = DateTime(2026, 10, 3, 15);
      final todayTrip = historyTrip(
        id: 't',
        endedAt: DateTime(2026, 10, 3, 11),
      );
      final yesterdayTrip = historyTrip(
        id: 'y',
        endedAt: DateTime(2026, 10, 2, 11),
      );

      final groups = HistoryDateGroup.group(
        [todayTrip, yesterdayTrip],
        now: now,
      );

      expect(groups.first.label.startsWith('Today'), isTrue);
      expect(groups.last.label.startsWith('Yesterday'), isTrue);
    });

    test('should group multiple trips on the same endedAt day together', () {
      final a = historyTrip(id: '1', endedAt: DateTime(2026, 10, 2, 10));
      final b = historyTrip(id: '2', endedAt: DateTime(2026, 10, 2, 18));

      final groups = HistoryDateGroup.group([a, b], now: DateTime(2026, 10, 5));

      expect(groups, hasLength(1));
      expect(groups.single.trips.map((t) => t.id), ['1', '2']);
    });
  });
}
