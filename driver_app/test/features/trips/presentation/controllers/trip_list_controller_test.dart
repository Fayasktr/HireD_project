import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_list_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late TripListController controller;

  setUp(() {
    repository = FakeTripRepository();
    controller = TripListController(GetDriverTripsUseCase(repository));
  });

  // Rule 1 + 15
  test(
    'should omit Closed trips from the list after load',
    () async {
      repository.tripsResult = Right([
        sampleTrip(id: 'a', status: TripStatus.assigned),
        sampleTrip(id: 'c', status: TripStatus.closed),
      ]);

      await controller.load();

      expect(controller.trips.map((t) => t.id), ['a']);
      expect(controller.errorMessage, isNull);
    },
  );

  // Rule 10
  test(
    'should remove a reassigned trip from the list',
    () {
      controller.trips = [
        sampleTrip(id: 'hd-1024'),
        sampleTrip(id: 'hd-1031'),
      ];

      controller.applyTripRemoved(
        tripId: 'hd-1024',
        currentlyViewingTripId: null,
      );

      expect(controller.trips.map((t) => t.id), ['hd-1031']);
      expect(controller.shouldLeaveOpenTrip, isFalse);
    },
  );

  // Rule 10
  test(
    'should signal leave when the open trip is reassigned',
    () {
      controller.trips = [sampleTrip(id: 'hd-1024')];

      controller.applyTripRemoved(
        tripId: 'hd-1024',
        currentlyViewingTripId: 'hd-1024',
      );

      expect(controller.trips, isEmpty);
      expect(controller.shouldLeaveOpenTrip, isTrue);
      expect(controller.leaveOpenTripMessage, isNotNull);
    },
  );

  // Rule 15
  test(
    'should remove a trip from the list when realtime status becomes Closed',
    () {
      controller.trips = [
        sampleTrip(id: 'hd-1024', status: TripStatus.ongoing),
      ];

      controller.applyRealtimeTripUpdate(
        sampleTrip(id: 'hd-1024', status: TripStatus.closed),
      );

      expect(controller.trips, isEmpty);
    },
  );

  // Rule 16
  test(
    'should set errorMessage and keep prior trips when load returns NetworkFailure',
    () async {
      controller.trips = [sampleTrip(id: 'kept')];
      repository.tripsResult = const Left(NetworkFailure());

      await controller.load();

      expect(controller.errorMessage, isNotNull);
      expect(controller.trips.map((t) => t.id), ['kept']);
    },
  );
}
