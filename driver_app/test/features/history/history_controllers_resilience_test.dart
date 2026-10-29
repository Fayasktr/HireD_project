import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_details_controller.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_list_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';
import 'fixtures.dart';

void main() {
  group('TripHistoryListController refresh failure', () {
    late FakeTripHistoryRepository repo;
    late TripHistoryListController controller;

    setUp(() {
      repo = FakeTripHistoryRepository(
        historyResult: Right(
          HistoryPage(items: [historyTrip(id: '1')], nextCursor: null),
        ),
      );
      controller = TripHistoryListController(
        getTripHistory: GetTripHistory(repo),
      );
    });

    test('should keep loaded trips and flag refreshFailed when refresh fails',
        () async {
      await controller.load();
      repo.historyResult = const Left(NetworkFailure());

      await controller.refresh();

      expect(controller.phase, TripHistoryListPhase.loaded);
      expect(controller.items.map((t) => t.id), ['1']);
      expect(controller.refreshFailed, isTrue);
      expect(controller.lastFailure, isA<NetworkFailure>());
    });

    test('should clear refreshFailed when the next refresh succeeds', () async {
      await controller.load();
      repo.historyResult = const Left(NetworkFailure());
      await controller.refresh();
      repo.historyResult = Right(
        HistoryPage(items: [historyTrip(id: '2')], nextCursor: null),
      );

      await controller.refresh();

      expect(controller.refreshFailed, isFalse);
      expect(controller.items.map((t) => t.id), ['2']);
    });

    test('should show the error phase when a refresh fails with no trips',
        () async {
      repo.historyResult = const Left(NetworkFailure());

      await controller.refresh();

      expect(controller.phase, TripHistoryListPhase.error);
      expect(controller.refreshFailed, isFalse);
    });

    test('should still wipe the list when a filter reload fails', () async {
      await controller.load();
      repo.historyResult = const Left(ServerFailure());

      await controller.load();

      expect(controller.phase, TripHistoryListPhase.error);
      expect(controller.items, isEmpty);
    });
  });

  group('TripHistoryDetailsController refresh', () {
    late FakeTripHistoryRepository repo;
    late TripHistoryDetailsController controller;

    setUp(() {
      repo = FakeTripHistoryRepository(
        detailsResult: Right(historyTripDetails(id: 'trip-1')),
      );
      controller = TripHistoryDetailsController(
        getTripHistoryDetails: GetTripHistoryDetails(repo),
      );
    });

    test('should refresh in place without a loading phase', () async {
      await controller.load(tripId: 'trip-1');
      final phases = <TripHistoryDetailsPhase>[];
      controller.addListener(() => phases.add(controller.phase));

      final failure = await controller.refresh();

      expect(failure, isNull);
      expect(phases, everyElement(TripHistoryDetailsPhase.loaded));
      expect(controller.phase, TripHistoryDetailsPhase.loaded);
    });

    test('should keep loaded content and return the failure when it fails',
        () async {
      await controller.load(tripId: 'trip-1');
      repo.detailsResult = const Left(NetworkFailure());

      final failure = await controller.refresh();

      expect(failure, isA<NetworkFailure>());
      expect(controller.phase, TripHistoryDetailsPhase.loaded);
      expect(controller.viewModel, isNotNull);
    });

    test('should expose the failure behind an error phase', () async {
      repo.detailsResult = const Left(UnauthorizedFailure());

      await controller.load(tripId: 'trip-1');

      expect(controller.phase, TripHistoryDetailsPhase.error);
      expect(controller.lastFailure, isA<UnauthorizedFailure>());
    });
  });
}
