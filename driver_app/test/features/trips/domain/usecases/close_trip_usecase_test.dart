import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late CloseTripUseCase useCase;

  setUp(() {
    repository = FakeTripRepository();
    useCase = CloseTripUseCase(repository);
  });

  test('should close DELIVERY when OTP + odometer valid and GPS clean', () async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      startOdometerReading: 1000,
    );
    repository.closeResult = Right(
      CloseTripResult(
        trip: trip.copyWith(status: TripStatus.closed),
        walletCreditAmount: 100,
        payoutHoldStatus: TripPayoutHoldStatus.none,
      ),
    );

    final result = await useCase(
      trip: trip,
      request: sampleCloseRequest(
        endOdometerReading: 1010,
        gpsDistanceKm: 10,
        otp: '123456',
      ),
    );

    expect(result.isRight(), isTrue);
    expect(repository.closeCallCount, 1);
  });

  test('should require OTP for DELIVERY', () async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      startOdometerReading: 1000,
    );

    final result = await useCase(
      trip: trip,
      request: sampleCloseRequest(otp: null, gpsDistanceKm: 10),
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.closeCallCount, 0);
  });

  test('should skip OTP for OTHER_WORKS when otpRequired is false', () async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      category: TripCategory.otherWorks,
      otpRequired: false,
      startOdometerReading: 1000,
    );

    final result = await useCase(
      trip: trip,
      request: sampleCloseRequest(
        otp: null,
        // Match odometer delta so discrepancy gating does not fire.
        endOdometerReading: 1010,
        gpsDistanceKm: 10,
      ),
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastCloseRequest?.otp, isNull);
  });

  test('should require OTP for OTHER_WORKS when otpRequired is true', () async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      category: TripCategory.otherWorks,
      otpRequired: true,
      startOdometerReading: 1000,
    );

    final result = await useCase(
      trip: trip,
      request: sampleCloseRequest(otp: null, gpsDistanceKm: 10),
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should allow close without explanation when GPS is missing', () async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      startOdometerReading: 1000,
    );

    final result = await useCase(
      trip: trip,
      request: sampleCloseRequest(
        gpsDistanceKm: null,
        driverExplanation: null,
      ),
    );

    expect(result.isRight(), isTrue);
  });

  test('should allow end odometer below start', () async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      startOdometerReading: 1000,
    );

    final result = await useCase(
      trip: trip,
      request: sampleCloseRequest(endOdometerReading: 999),
    );

    expect(result.isRight(), isTrue);
  });

  test('should reject end odometer equal to start', () async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      startOdometerReading: 1000,
    );

    final result = await useCase(
      trip: trip,
      request: sampleCloseRequest(endOdometerReading: 1000),
    );

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should forward confirmZeroExpenses', () async {
    final trip = sampleTrip(
      status: TripStatus.ongoing,
      startOdometerReading: 1000,
    );

    await useCase(
      trip: trip,
      request: sampleCloseRequest(confirmZeroExpenses: true),
    );

    expect(repository.lastCloseRequest?.confirmZeroExpenses, isTrue);
  });
}
