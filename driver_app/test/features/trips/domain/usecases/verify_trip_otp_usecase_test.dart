import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late CloseTripUseCase useCase;
  final fixedNow = DateTime.utc(2026, 10, 12, 5, 56);

  setUp(() {
    repository = FakeTripRepository();
    useCase = CloseTripUseCase(repository);
  });

  CloseTripRequest request({
    String? otp = '123456',
    String explanation =
        'GPS unavailable under warehouse canopy during close.',
  }) {
    return CloseTripRequest(
      endOdometerReading: 200,
      endOdometerPhotoPath: '/end.jpg',
      otp: otp,
      gpsDistanceKm: null,
      driverExplanation: explanation,
    );
  }

  test('should reject OTP that is not exactly 6 digits when required', () async {
    final trip = sampleTrip(status: TripStatus.ongoing).copyWith(
      startOdometerReading: 100,
    );

    for (final otp in ['', '12345', '1234567', 'abcdef', '12ab56']) {
      final result = await useCase(
        trip: trip,
        request: request(otp: otp),
      );
      expect(
        result.getLeft().toNullable(),
        isA<ValidationFailure>(),
        reason: 'otp="$otp"',
      );
    }
    expect(repository.closeCallCount, 0);
  });

  test('should keep trip Ongoing and return error when OTP is wrong', () async {
    final trip = sampleTrip(status: TripStatus.ongoing).copyWith(
      startOdometerReading: 100,
    );
    repository.closeResult = const Left(ValidationFailure('Wrong OTP'));

    final result = await useCase(trip: trip, request: request());

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(trip.status, TripStatus.ongoing);
  });

  test('should expose wallet credit from the API response on success', () async {
    final trip = sampleTrip(status: TripStatus.ongoing).copyWith(
      startOdometerReading: 100,
    );
    repository.closeResult = Right(
      CloseTripResult(
        trip: trip.copyWith(
          status: TripStatus.closed,
          completedAt: fixedNow,
          walletCreditAmount: 855,
        ),
        walletCreditAmount: 855,
      ),
    );

    final result = await useCase(trip: trip, request: request());

    expect(result.isRight(), isTrue);
    expect(result.getOrElse((_) => throw StateError('')).walletCreditAmount, 855);
  });

  test('should reject close when trip is not Ongoing', () async {
    final trip = sampleTrip(status: TripStatus.assigned).copyWith(
      startOdometerReading: 100,
    );

    final result = await useCase(trip: trip, request: request());

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.closeCallCount, 0);
  });
}
