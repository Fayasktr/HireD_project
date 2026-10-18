import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_reason.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/services/concern_location_service.dart';
import 'package:driver_app/features/concern/domain/usecases/create_emergency_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeConcernRepository repository;
  late FakeConcernLocationService locationService;
  late CreateEmergencyConcernUseCase useCase;

  setUp(() {
    repository = FakeConcernRepository();
    locationService = FakeConcernLocationService();
    useCase = CreateEmergencyConcernUseCase(
      repository,
      locationService: locationService,
    );
  });

  const description = 'Rear tire punctured near pickup.';

  // Invalid state — only Ongoing
  test('should reject emergency when trip is assigned', () async {
    final trip = sampleTrip(status: TripStatus.assigned);

    final result = await useCase(
      trip: trip,
      reason: EmergencyConcernReason.accident,
      description: description,
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.createCallCount, 0);
  });

  test('should reject emergency when trip is closed', () async {
    final trip = sampleTrip(status: TripStatus.closed);

    final result = await useCase(
      trip: trip,
      reason: EmergencyConcernReason.flatTire,
      description: description,
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.createCallCount, 0);
  });

  // Rule 5 — location never blocks
  test(
    'should submit emergency without location when GPS is unavailable',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);
      locationService.fail = true;

      final result = await useCase(
        trip: trip,
        reason: EmergencyConcernReason.flatTire,
        description: description,
      );

      expect(result.isRight(), isTrue);
      expect(repository.createCallCount, 1);
      expect(repository.lastLocation, isNull);
      expect(repository.lastType, ConcernType.emergency);
    },
  );

  test('should include location when GPS succeeds', () async {
    final trip = sampleTrip(status: TripStatus.ongoing);
    locationService.location = const ConcernLocation(
      latitude: 9.9816,
      longitude: 76.2999,
    );

    final result = await useCase(
      trip: trip,
      reason: EmergencyConcernReason.vehicleBreakdown,
      description: description,
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastLocation?.latitude, 9.9816);
    expect(repository.lastLocation?.longitude, 76.2999);
  });

  test(
    'should prefer explicit location over device lookup when provided',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);
      locationService.location = const ConcernLocation(
        latitude: 1,
        longitude: 1,
      );
      const explicit = ConcernLocation(latitude: 9.9, longitude: 76.3);

      await useCase(
        trip: trip,
        reason: EmergencyConcernReason.policeIssue,
        description: description,
        location: explicit,
      );

      expect(repository.lastLocation, explicit);
    },
  );

  // Rule 4
  test('should not change trip status when emergency succeeds', () async {
    final trip = sampleTrip(status: TripStatus.ongoing);

    final result = await useCase(
      trip: trip,
      reason: EmergencyConcernReason.medicalEmergency,
      description: description,
    );

    expect(result.isRight(), isTrue);
    expect(trip.status, TripStatus.ongoing);
  });

  // Duplicate submit
  test(
    'should send only one emergency when called twice while in flight',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);
      repository.createDelay = const Duration(milliseconds: 50);

      final first = useCase(
        trip: trip,
        reason: EmergencyConcernReason.accident,
        description: description,
      );
      final second = useCase(
        trip: trip,
        reason: EmergencyConcernReason.accident,
        description: description,
      );
      await Future.wait([first, second]);

      expect(repository.createCallCount, 1);
    },
  );

  // Network failure
  test('should return NetworkFailure when repository fails', () async {
    final trip = sampleTrip(status: TripStatus.ongoing);
    repository.createResult = const Left(NetworkFailure());

    final result = await useCase(
      trip: trip,
      reason: EmergencyConcernReason.other,
      description: description,
    );

    expect(result.getLeft().toNullable(), isA<NetworkFailure>());
    expect(trip.status, TripStatus.ongoing);
  });

  test('should reject when description is invalid', () async {
    final trip = sampleTrip(status: TripStatus.ongoing);

    final result = await useCase(
      trip: trip,
      reason: EmergencyConcernReason.accident,
      description: 'short',
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.createCallCount, 0);
  });

  test('should submit without location when location service throws', () async {
    final trip = sampleTrip(status: TripStatus.ongoing);
    useCase = CreateEmergencyConcernUseCase(
      repository,
      locationService: _ThrowingLocationService(),
    );

    final result = await useCase(
      trip: trip,
      reason: EmergencyConcernReason.accident,
      description: description,
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastLocation, isNull);
  });

  test('should reject when trip id is empty', () async {
    final trip = sampleTrip(id: '  ', status: TripStatus.ongoing);

    final result = await useCase(
      trip: trip,
      reason: EmergencyConcernReason.flatTire,
      description: description,
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.createCallCount, 0);
  });
}

class _ThrowingLocationService implements ConcernLocationService {
  @override
  Future<ConcernLocation?> currentLocation() async {
    throw Exception('gps unavailable');
  }
}
