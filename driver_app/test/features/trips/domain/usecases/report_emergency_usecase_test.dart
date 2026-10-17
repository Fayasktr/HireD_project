import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/report_emergency_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late ReportEmergencyUseCase useCase;

  setUp(() {
    repository = FakeTripRepository();
    useCase = ReportEmergencyUseCase(repository);
  });

  // Rule 7
  test(
    'should reject emergency when trip is not Ongoing',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);

      final result = await useCase(
        trip: trip,
        category: EmergencyCategory.accident,
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.reportEmergencyCallCount, 0);
    },
  );

  test(
    'should report emergency when trip is Ongoing even without location',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final result = await useCase(
        trip: trip,
        category: EmergencyCategory.flatTire,
        location: null,
      );

      expect(result.isRight(), isTrue);
      expect(repository.reportEmergencyCallCount, 1);
    },
  );

  // Rule 6
  test(
    'should send only one emergency request when called twice while in flight',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final first = useCase(
        trip: trip,
        category: EmergencyCategory.accident,
      );
      final second = useCase(
        trip: trip,
        category: EmergencyCategory.accident,
      );
      await Future.wait([first, second]);

      expect(repository.reportEmergencyCallCount, 1);
    },
  );

  // Rule 16
  test(
    'should return NetworkFailure when repository fails',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);
      repository.reportEmergencyResult = const Left(NetworkFailure());

      final result = await useCase(
        trip: trip,
        category: EmergencyCategory.policeIssue,
      );

      expect(result.getLeft().toNullable(), isA<NetworkFailure>());
      expect(trip.status, TripStatus.ongoing);
    },
  );
}
