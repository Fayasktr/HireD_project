import 'package:driver_app/features/history/data/repositories/fake_trip_history_repository.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  // PHASE1-DUMMY backed fake — encodes list filter / period rules for Phase 3.
  const repo = FakeTripHistoryRepository(artificialDelay: Duration.zero);

  group('FakeTripHistoryRepository filter rules', () {
    test('should return only completed outcomes when filter is completed',
        () async {
      final result = await repo.getHistory(
        filter: HistoryFilter.completed,
        period: HistoryPeriod.allTime,
        limit: 50,
      );

      final page = result.getOrElse((_) => throw StateError('expected page'));
      expect(page.items, isNotEmpty);
      expect(
        page.items.every((t) => t.outcome == TripOutcome.completed),
        isTrue,
      );
    });

    test(
        'should return trips with issues plus closedByAdmin missed cancelled when filter is issues',
        () async {
      final result = await repo.getHistory(
        filter: HistoryFilter.issues,
        period: HistoryPeriod.allTime,
        limit: 50,
      );

      final page = result.getOrElse((_) => throw StateError('expected page'));
      expect(page.items, isNotEmpty);
      for (final trip in page.items) {
        final ok = trip.issue != null ||
            trip.outcome == TripOutcome.closedByAdmin ||
            trip.outcome == TripOutcome.missed ||
            trip.outcome == TripOutcome.cancelled;
        expect(ok, isTrue, reason: trip.tripCode);
      }
    });

    test('should never include non-terminal outcomes in history pages', () async {
      final result = await repo.getHistory(
        filter: HistoryFilter.all,
        period: HistoryPeriod.allTime,
        limit: 50,
      );

      final page = result.getOrElse((_) => throw StateError('expected page'));
      for (final trip in page.items) {
        expect(
          trip.outcome,
          isNot(TripOutcome.unknown),
          reason: 'dummy matrix uses known terminal outcomes',
        );
      }
    });

    test('should sort by endedAt descending', () async {
      final result = await repo.getHistory(
        filter: HistoryFilter.all,
        period: HistoryPeriod.allTime,
        limit: 50,
      );

      final page = result.getOrElse((_) => throw StateError('expected page'));
      for (var i = 1; i < page.items.length; i++) {
        expect(
          page.items[i - 1].endedAt.isBefore(page.items[i].endedAt),
          isFalse,
        );
      }
    });

    test('should page with cursor and limit without duplicating ids', () async {
      final first = await repo.getHistory(
        filter: HistoryFilter.all,
        period: HistoryPeriod.allTime,
        limit: 5,
      );
      final page1 = first.getOrElse((_) => throw StateError('expected page'));
      expect(page1.nextCursor, isNotNull);

      final second = await repo.getHistory(
        filter: HistoryFilter.all,
        period: HistoryPeriod.allTime,
        cursor: page1.nextCursor,
        limit: 5,
      );
      final page2 = second.getOrElse((_) => throw StateError('expected page'));

      final ids = {...page1.items.map((t) => t.id), ...page2.items.map((t) => t.id)};
      expect(ids.length, page1.items.length + page2.items.length);
    });
  });
}
