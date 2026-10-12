import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late GetDriverTripsUseCase useCase;

  setUp(() {
    repository = FakeTripRepository();
    useCase = GetDriverTripsUseCase(repository);
  });

  // Rule 1
  test(
    'should return only Assigned and Ongoing trips when repository has closed trips',
    () async {
      repository.tripsResult = Right([
        sampleTrip(id: '1', status: TripStatus.assigned),
        sampleTrip(id: '2', status: TripStatus.ongoing),
        sampleTrip(id: '3', status: TripStatus.closed),
      ]);

      final result = await useCase();

      expect(result.isRight(), isTrue);
      final trips = result.getOrElse((_) => []);
      expect(trips.map((t) => t.id), ['1', '2']);
      expect(trips.every((t) => t.status != TripStatus.closed), isTrue);
    },
  );

  // Rule 18
  test(
    'should return only trips belonging to the authenticated driver',
    () async {
      repository.tripsResult = Right([
        sampleTrip(id: 'mine', driverId: 'driver-1'),
        sampleTrip(id: 'other', driverId: 'driver-2'),
      ]);

      final result = await useCase();

      expect(result.isRight(), isTrue);
      final trips = result.getOrElse((_) => []);
      expect(trips.every((t) => t.driverId == 'driver-1'), isTrue);
      expect(trips.map((t) => t.id), ['mine']);
    },
  );

  // Rule 16
  test(
    'should return a NetworkFailure when the repository fails to load',
    () async {
      repository.tripsResult = const Left(NetworkFailure());

      final result = await useCase();

      expect(result.getLeft().toNullable(), isA<NetworkFailure>());
    },
  );

  test('should return an empty list when there are no open trips', () async {
    repository.tripsResult = const Right([]);

    final result = await useCase();

    expect(result.isRight(), isTrue);
    expect(result.getOrElse((_) => [sampleTrip()]), isEmpty);
  });
}
