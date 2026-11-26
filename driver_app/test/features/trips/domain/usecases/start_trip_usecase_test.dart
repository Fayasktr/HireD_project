import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/entities/vehicle_photo_set.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

const _photos = VehiclePhotoSet(
  front: 'f',
  back: 'b',
  left: 'l',
  right: 'r',
);

void main() {
  late FakeTripRepository repository;
  late StartTripUseCase useCase;

  setUp(() {
    repository = FakeTripRepository();
    useCase = StartTripUseCase(repository);
  });

  StartTripRequest validDeliveryRequest({TripLocation? location}) {
    return StartTripRequest(
      startOdometerReading: 100,
      startOdometerPhotoPath: '/odo.jpg',
      vehiclePhotos: _photos,
      location: location,
    );
  }

  test('should reject start when the trip is not Assigned', () async {
    final trip = sampleTrip(status: TripStatus.ongoing);

    final result = await useCase(
      trip: trip,
      request: validDeliveryRequest(),
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.startCallCount, 0);
  });

  test('should reject start when odometer photo missing', () async {
    final trip = sampleTrip(status: TripStatus.assigned).copyWith(
      category: TripCategory.delivery,
    );

    final result = await useCase(
      trip: trip,
      request: const StartTripRequest(
        startOdometerReading: 10,
        startOdometerPhotoPath: '',
        vehiclePhotos: _photos,
      ),
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.startCallCount, 0);
  });

  test('should start successfully without selfie (Phase 2)', () async {
    final trip = sampleTrip(status: TripStatus.assigned);
    repository.startResult = Right(
      trip.copyWith(status: TripStatus.ongoing),
    );

    final result = await useCase(
      trip: trip,
      request: validDeliveryRequest(),
    );

    expect(result.isRight(), isTrue);
    expect(repository.startCallCount, 1);
    expect(repository.lastStartRequest?.selfiePath, isNull);
  });

  test('should forward location when available', () async {
    const location = TripLocation(latitude: 9.98, longitude: 76.28);
    final trip = sampleTrip(status: TripStatus.assigned);

    await useCase(
      trip: trip,
      request: validDeliveryRequest(location: location),
    );

    expect(repository.lastStartLocation, location);
  });

  test('should keep trip Assigned when start fails', () async {
    final trip = sampleTrip(status: TripStatus.assigned);
    repository.startResult = const Left(ServerFailure('start failed'));

    final result = await useCase(
      trip: trip,
      request: validDeliveryRequest(),
    );

    expect(result.getLeft().toNullable(), isA<ServerFailure>());
    expect(trip.status, TripStatus.assigned);
  });
}
