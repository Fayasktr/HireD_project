import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late StartTripUseCase useCase;
  final fixedNow = DateTime.utc(2026, 10, 12, 5, 4);

  setUp(() {
    repository = FakeTripRepository();
    useCase = StartTripUseCase(repository);
  });

  // Rule 2
  test(
    'should reject start when the trip is not Assigned',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final result = await useCase(
        trip: trip,
        selfiePath: '/selfie.jpg',
        timestamp: fixedNow,
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.startCallCount, 0);
    },
  );

  // Rule 3
  test(
    'should reject start when selfie path is null or empty',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);

      final missing = await useCase(
        trip: trip,
        selfiePath: null,
        timestamp: fixedNow,
      );
      final empty = await useCase(
        trip: trip,
        selfiePath: '',
        timestamp: fixedNow,
      );

      expect(missing.getLeft().toNullable(), isA<ValidationFailure>());
      expect(empty.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.startCallCount, 0);
    },
  );

  // Rule 3 (cancel selfie): covered manually — start is never invoked, so no
  // automated assertion here (would pass without Phase 3 logic).

  // Rule 4
  test(
    'should start successfully when location is null',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);
      repository.startResult = Right(
        trip.copyWith(status: TripStatus.ongoing, startedAt: fixedNow),
      );

      final result = await useCase(
        trip: trip,
        selfiePath: '/selfie.jpg',
        timestamp: fixedNow,
        location: null,
      );

      expect(result.isRight(), isTrue);
      expect(result.getOrElse((_) => trip).status, TripStatus.ongoing);
      expect(repository.lastStartLocation, isNull);
      expect(repository.lastStartTimestamp, fixedNow);
      expect(repository.lastSelfiePath, '/selfie.jpg');
    },
  );

  // Rule 4
  test(
    'should forward timestamp and location when location is available',
    () async {
      const location = TripLocation(latitude: 9.98, longitude: 76.28);
      final trip = sampleTrip(status: TripStatus.assigned);

      await useCase(
        trip: trip,
        selfiePath: '/selfie.jpg',
        timestamp: fixedNow,
        location: location,
      );

      expect(repository.lastStartLocation, location);
      expect(repository.lastStartTimestamp, fixedNow);
    },
  );

  // Rule 5
  test(
    'should keep trip Assigned when start fails',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);
      repository.startResult = const Left(ServerFailure('start failed'));

      final result = await useCase(
        trip: trip,
        selfiePath: '/selfie.jpg',
        timestamp: fixedNow,
      );

      expect(result.getLeft().toNullable(), isA<ServerFailure>());
      expect(trip.status, TripStatus.assigned);
    },
  );

  // Rule 5 — selfie retained for retry (caller keeps path; use case accepts same path again)
  test(
    'should allow retry with the same selfie path after a failed start',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);
      repository.startResult = const Left(NetworkFailure());

      await useCase(
        trip: trip,
        selfiePath: '/kept-selfie.jpg',
        timestamp: fixedNow,
      );

      repository.startResult = Right(
        trip.copyWith(status: TripStatus.ongoing, startedAt: fixedNow),
      );

      final retry = await useCase(
        trip: trip,
        selfiePath: '/kept-selfie.jpg',
        timestamp: fixedNow,
      );

      expect(retry.isRight(), isTrue);
      expect(repository.lastSelfiePath, '/kept-selfie.jpg');
      expect(repository.startCallCount, 2);
    },
  );

  // Rule 6
  test(
    'should send only one start request when called twice while in flight',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);
      repository.startResult = Right(
        trip.copyWith(status: TripStatus.ongoing, startedAt: fixedNow),
      );

      final first = useCase(
        trip: trip,
        selfiePath: '/selfie.jpg',
        timestamp: fixedNow,
      );
      final second = useCase(
        trip: trip,
        selfiePath: '/selfie.jpg',
        timestamp: fixedNow,
      );

      await Future.wait([first, second]);

      expect(repository.startCallCount, 1);
    },
  );

  // Rule 16
  test(
    'should return NetworkFailure and leave status unchanged on network error',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);
      repository.startResult = const Left(NetworkFailure());

      final result = await useCase(
        trip: trip,
        selfiePath: '/selfie.jpg',
        timestamp: fixedNow,
      );

      expect(result.getLeft().toNullable(), isA<NetworkFailure>());
      expect(trip.status, TripStatus.assigned);
    },
  );
}
