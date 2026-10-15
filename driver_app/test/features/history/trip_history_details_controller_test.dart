import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/presentation/controllers/trip_history_details_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';
import 'fixtures.dart';

void main() {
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

  group('TripHistoryDetailsController load', () {
    test('should load details and expose loaded phase when request succeeds',
        () async {
      await controller.load(tripId: 'trip-1');

      expect(controller.phase, TripHistoryDetailsPhase.loaded);
      expect(controller.viewModel, isNotNull);
      expect(controller.viewModel!.id, 'trip-1');
      expect(repo.lastDetailsId, 'trip-1');
    });

    test('should paint header immediately when listSummary is provided',
        () async {
      repo.detailsDelay = const Duration(milliseconds: 50);
      final summary = historyTrip(id: 'trip-1', tripCode: 'HD-1001');

      final future = controller.load(tripId: 'trip-1', listSummary: summary);

      expect(controller.viewModel, isNotNull);
      expect(controller.viewModel!.header.tripCodeLabel, contains('HD-1001'));
      expect(controller.phase, TripHistoryDetailsPhase.loading);

      await future;
      expect(controller.phase, TripHistoryDetailsPhase.loaded);
    });

    test('should show full loading without header when only trip id is provided',
        () async {
      repo.detailsDelay = const Duration(milliseconds: 30);
      final future = controller.load(tripId: 'trip-1');

      expect(controller.viewModel, isNull);
      expect(controller.phase, TripHistoryDetailsPhase.loading);

      await future;
      expect(controller.phase, TripHistoryDetailsPhase.loaded);
    });

    test('should map 404 to notFound phase', () async {
      repo.detailsResult = const Left(NotFoundFailure());

      await controller.load(tripId: 'missing');

      expect(controller.phase, TripHistoryDetailsPhase.notFound);
    });

    test('should map network failure to noInternet or error phase', () async {
      repo.detailsResult = const Left(NetworkFailure());

      await controller.load(tripId: 'trip-1');

      expect(
        controller.phase,
        anyOf(
          TripHistoryDetailsPhase.noInternet,
          TripHistoryDetailsPhase.error,
        ),
      );
    });

    test('should ignore late response from a previous trip id', () async {
      repo.detailsDelay = const Duration(milliseconds: 80);
      final first = controller.load(tripId: 'trip-slow');
      repo.detailsResult = Right(historyTripDetails(id: 'trip-fast'));
      repo.detailsDelay = Duration.zero;
      await controller.load(tripId: 'trip-fast');
      await first;

      expect(controller.viewModel?.id, 'trip-fast');
      expect(controller.phase, TripHistoryDetailsPhase.loaded);
    });

    test('should reload current trip when retry is called after error', () async {
      repo.detailsResult = const Left(NetworkFailure());
      await controller.load(tripId: 'trip-1');
      repo.detailsResult = Right(historyTripDetails(id: 'trip-1'));

      await controller.retry();

      expect(controller.phase, TripHistoryDetailsPhase.loaded);
      expect(controller.viewModel?.id, 'trip-1');
    });
  });
}
