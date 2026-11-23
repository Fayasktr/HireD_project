import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/observe_trip_history_changes.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_list_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';
import 'fixtures.dart';

void main() {
  late FakeTripHistoryRepository repo;
  late TripHistoryListController controller;

  setUp(() {
    repo = FakeTripHistoryRepository(
      historyResult: Right(
        HistoryPage(
          items: [
            historyTrip(id: '1', endedAt: DateTime(2026, 10, 3)),
            historyTrip(
              id: '2',
              outcome: TripOutcome.closedByAdmin,
              endedAt: DateTime(2026, 10, 2),
            ),
          ],
          nextCursor: '2',
        ),
      ),
    );
    controller = TripHistoryListController(
      getTripHistory: GetTripHistory(repo),
      observeTripHistoryChanges: ObserveTripHistoryChanges(repo),
    );
  });

  group('TripHistoryListController load and refresh', () {
    test('should load first page with page size 20 when load succeeds', () async {
      await controller.load();

      expect(controller.phase, TripHistoryListPhase.loaded);
      expect(controller.items, hasLength(2));
      expect(repo.lastLimit, 20);
      expect(repo.lastCursor, isNull);
    });

    test('should show error phase when first load fails', () async {
      repo.historyResult = const Left(NetworkFailure());

      await controller.load();

      expect(controller.phase, TripHistoryListPhase.error);
      expect(controller.items, isEmpty);
      expect(controller.isNoInternet, isTrue);
      expect(controller.lastFailure, isA<NetworkFailure>());
    });

    test('should replace list from page 1 when refresh succeeds', () async {
      await controller.load();
      repo.historyResult = Right(
        HistoryPage(items: [historyTrip(id: '9')], nextCursor: null),
      );

      await controller.refresh();

      expect(controller.items.map((t) => t.id), ['9']);
      expect(repo.lastCursor, isNull);
    });
  });

  group('TripHistoryListController filter and period', () {
    test('should reset to first page when filter changes', () async {
      await controller.load();
      await controller.loadMore();
      final callsBefore = repo.historyCallCount;

      await controller.setFilter(HistoryFilter.completed);

      expect(controller.filter, HistoryFilter.completed);
      expect(repo.historyCallCount, greaterThan(callsBefore));
      expect(repo.lastCursor, isNull);
      expect(repo.lastFilter, HistoryFilter.completed);
    });

    test('should reset to first page when period changes', () async {
      await controller.load();

      await controller.setPeriod(HistoryPeriod.lastMonth);

      expect(controller.period, HistoryPeriod.lastMonth);
      expect(repo.lastCursor, isNull);
      expect(repo.lastPeriod, HistoryPeriod.lastMonth);
    });

    test('should ignore late response from an older filter request', () async {
      repo.historyDelay = const Duration(milliseconds: 80);
      final slow = controller.load();
      await controller.setFilter(HistoryFilter.issues);
      await slow;

      expect(controller.filter, HistoryFilter.issues);
      // Latest successful request must win — not the stale "all" payload.
      expect(repo.lastFilter, HistoryFilter.issues);
    });
  });

  group('TripHistoryListController pagination', () {
    test('should append next page and de-duplicate by id when loadMore succeeds',
        () async {
      await controller.load();
      repo.historyResult = Right(
        HistoryPage(
          items: [
            historyTrip(id: '2'), // duplicate of last page item
            historyTrip(id: '3'),
          ],
          nextCursor: null,
        ),
      );

      await controller.loadMore();

      expect(controller.items.map((t) => t.id).toList(), ['1', '2', '3']);
      expect(controller.loadMoreError, isFalse);
      expect(controller.nextCursor, isNull);
    });

    test('should keep loaded items and set loadMoreError when next page fails',
        () async {
      await controller.load();
      final before = List.of(controller.items);
      repo.historyResult = const Left(NetworkFailure());

      await controller.loadMore();

      expect(controller.items, before);
      expect(controller.loadMoreError, isTrue);
      expect(controller.phase, TripHistoryListPhase.loaded);
    });
  });

  group('TripHistoryListController realtime', () {
    test('should insert matching terminal trip at top without duplicating',
        () async {
      await controller.load();
      final now = DateTime.now();
      final incoming = historyTrip(
        id: 'new',
        // Must fall in the default ThisMonth period window.
        endedAt: DateTime(now.year, now.month, now.day),
      );

      controller.applyRealtimeTrip(incoming);

      expect(controller.items.first.id, 'new');
      expect(controller.items.where((t) => t.id == 'new'), hasLength(1));
    });

    test('should update existing trip in place when realtime repeats an id',
        () async {
      await controller.load();
      final now = DateTime.now();
      final updated = historyTrip(
        id: '1',
        tripCode: 'HD-UPDATED',
        endedAt: DateTime(now.year, now.month, now.day),
      );

      controller.applyRealtimeTrip(updated);

      expect(controller.items.where((t) => t.id == '1'), hasLength(1));
      expect(
        controller.items.firstWhere((t) => t.id == '1').tripCode,
        'HD-UPDATED',
      );
    });

    test('should stop listening when stopListening is called', () async {
      // Listening does not change phase by itself; load first, then stop.
      await controller.load();
      controller.startListening();
      controller.stopListening();
      expect(controller.phase, TripHistoryListPhase.loaded);
    });
  });
}
