import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';
import 'fixtures.dart';

void main() {
  group('GetTripHistory', () {
    test('should return page from repository on success', () async {
      final trip = historyTrip();
      final repo = FakeTripHistoryRepository(
        historyResult: Right(
          HistoryPage(items: [trip], nextCursor: null),
        ),
      );
      final useCase = GetTripHistory(repo);

      final result = await useCase(
        filter: HistoryFilter.all,
        period: HistoryPeriod.allTime,
        limit: 20,
      );

      expect(result.isRight(), isTrue);
      expect(repo.lastFilter, HistoryFilter.all);
      expect(repo.lastLimit, 20);
      result.fold((_) => fail('expected success'), (page) {
        expect(page.items, [trip]);
        expect(page.nextCursor, isNull);
      });
    });

    test('should forward network failure from repository', () async {
      final repo = FakeTripHistoryRepository(
        historyResult: const Left(NetworkFailure()),
      );
      final useCase = GetTripHistory(repo);

      final result = await useCase(
        filter: HistoryFilter.completed,
        period: HistoryPeriod.thisMonth,
      );

      expect(result, const Left(NetworkFailure()));
    });

    test('should pass cursor for pagination', () async {
      final repo = FakeTripHistoryRepository(
        historyResult: Right(
          HistoryPage(items: [historyTrip(id: '2')], nextCursor: '2'),
        ),
      );
      final useCase = GetTripHistory(repo);

      await useCase(
        filter: HistoryFilter.issues,
        period: HistoryPeriod.lastMonth,
        cursor: '1',
        limit: 20,
      );

      expect(repo.lastCursor, '1');
      expect(repo.lastFilter, HistoryFilter.issues);
    });
  });
}
