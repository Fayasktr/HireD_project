import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/raise_concern_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late RaiseConcernUseCase useCase;

  setUp(() {
    repository = FakeTripRepository();
    useCase = RaiseConcernUseCase(repository);
  });

  // Rule 7
  test(
    'should reject concern when trip is not Assigned',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final result = await useCase(
        trip: trip,
        reason: ConcernReason.vehicleIssue,
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.raiseConcernCallCount, 0);
    },
  );

  // Rule 8
  test(
    'should reject concern when reason is missing',
    () async {
      // Simulated by requiring a non-null reason at call site; Other without
      // description is the validation path under test.
      final trip = sampleTrip(status: TripStatus.assigned);

      final result = await useCase(
        trip: trip,
        reason: ConcernReason.other,
        description: null,
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.raiseConcernCallCount, 0);
    },
  );

  // Rule 8
  test(
    'should reject Other concern when description is empty',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);

      final result = await useCase(
        trip: trip,
        reason: ConcernReason.other,
        description: '   ',
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.raiseConcernCallCount, 0);
    },
  );

  // Rule 8
  test(
    'should accept a non-Other reason without description',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);

      final result = await useCase(
        trip: trip,
        reason: ConcernReason.scheduleConflict,
      );

      expect(result.isRight(), isTrue);
      expect(repository.raiseConcernCallCount, 1);
    },
  );

  // Rule 9
  test(
    'should not change trip status when concern succeeds',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);

      final result = await useCase(
        trip: trip,
        reason: ConcernReason.familyEmergency,
      );

      expect(result.isRight(), isTrue);
      expect(trip.status, TripStatus.assigned);
    },
  );

  // Rule 6
  test(
    'should send only one concern request when called twice while in flight',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);

      final first = useCase(
        trip: trip,
        reason: ConcernReason.vehicleIssue,
      );
      final second = useCase(
        trip: trip,
        reason: ConcernReason.vehicleIssue,
      );
      await Future.wait([first, second]);

      expect(repository.raiseConcernCallCount, 1);
    },
  );

  // Rule 16
  test(
    'should return NetworkFailure when repository fails',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);
      repository.raiseConcernResult = const Left(NetworkFailure());

      final result = await useCase(
        trip: trip,
        reason: ConcernReason.vehicleIssue,
      );

      expect(result.getLeft().toNullable(), isA<NetworkFailure>());
      expect(trip.status, TripStatus.assigned);
    },
  );
}
