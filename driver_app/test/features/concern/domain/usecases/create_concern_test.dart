import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_reason.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/usecases/create_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeConcernRepository repository;
  late CreateConcernUseCase useCase;

  setUp(() {
    repository = FakeConcernRepository();
    useCase = CreateConcernUseCase(repository);
  });

  const description = 'Vehicle is not starting properly.';

  // Rule 3 — tied to trip
  test('should send the trip id when creating a concern', () async {
    final trip = sampleTrip(id: 'trip-99', status: TripStatus.assigned);

    final result = await useCase(
      trip: trip,
      reason: PreTripConcernReason.vehicleIssue,
      description: description,
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastTripId, 'trip-99');
    expect(repository.lastType, ConcernType.preTrip);
  });

  // Rule 4 — does not remove assignment
  test('should not change trip status when concern succeeds', () async {
    final trip = sampleTrip(status: TripStatus.assigned);

    final result = await useCase(
      trip: trip,
      reason: PreTripConcernReason.familyEmergency,
      description: description,
    );

    expect(result.isRight(), isTrue);
    expect(trip.status, TripStatus.assigned);
  });

  // Invalid state — only Assigned
  test('should reject concern when trip is ongoing', () async {
    final trip = sampleTrip(status: TripStatus.ongoing);

    final result = await useCase(
      trip: trip,
      reason: PreTripConcernReason.scheduleConflict,
      description: description,
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.createCallCount, 0);
  });

  test('should reject concern when trip is closed', () async {
    final trip = sampleTrip(status: TripStatus.closed);

    final result = await useCase(
      trip: trip,
      reason: PreTripConcernReason.other,
      description: description,
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.createCallCount, 0);
  });

  // Rule 1 / 2 — validation
  test('should reject when description is too short', () async {
    final trip = sampleTrip(status: TripStatus.assigned);

    final result = await useCase(
      trip: trip,
      reason: PreTripConcernReason.vehicleIssue,
      description: 'too short',
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.createCallCount, 0);
  });

  // Duplicate submit
  test(
    'should send only one request when called twice while in flight',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);
      repository.createDelay = const Duration(milliseconds: 50);

      final first = useCase(
        trip: trip,
        reason: PreTripConcernReason.vehicleIssue,
        description: description,
      );
      final second = useCase(
        trip: trip,
        reason: PreTripConcernReason.vehicleIssue,
        description: description,
      );
      await Future.wait([first, second]);

      expect(repository.createCallCount, 1);
    },
  );

  // Network failure
  test('should return NetworkFailure when repository fails', () async {
    final trip = sampleTrip(status: TripStatus.assigned);
    repository.createResult = const Left(NetworkFailure());

    final result = await useCase(
      trip: trip,
      reason: PreTripConcernReason.unableToReachPickup,
      description: description,
    );

    expect(result.getLeft().toNullable(), isA<NetworkFailure>());
    expect(trip.status, TripStatus.assigned);
  });

  test('should return PENDING_REVIEW status on success', () async {
    final trip = sampleTrip(status: TripStatus.assigned);

    final result = await useCase(
      trip: trip,
      reason: PreTripConcernReason.scheduleConflict,
      description: description,
    );

    expect(result.isRight(), isTrue);
    expect(result.getRight().toNullable()?.status, ConcernStatus.pendingReview);
  });

  test('should map reason to API value when calling repository', () async {
    final trip = sampleTrip(status: TripStatus.assigned);

    await useCase(
      trip: trip,
      reason: PreTripConcernReason.unableToReachPickup,
      description: description,
    );

    expect(repository.lastReason, 'UNABLE_TO_REACH_PICKUP');
    expect(repository.lastDescription, description);
  });

  test('should reject when trip id is empty', () async {
    final trip = sampleTrip(id: '   ', status: TripStatus.assigned);

    final result = await useCase(
      trip: trip,
      reason: PreTripConcernReason.vehicleIssue,
      description: description,
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.createCallCount, 0);
  });
}
