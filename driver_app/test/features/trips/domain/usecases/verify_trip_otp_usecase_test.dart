import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_trip_otp_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRepository repository;
  late VerifyTripOtpUseCase useCase;
  final fixedNow = DateTime.utc(2026, 10, 12, 5, 56);

  setUp(() {
    repository = FakeTripRepository();
    useCase = VerifyTripOtpUseCase(repository);
  });

  // Rule 12 — incomplete OTP rejected by use case if somehow submitted
  test(
    'should reject OTP that is not exactly 6 digits',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      for (final otp in ['', '12345', '1234567', 'abcdef', '12ab56']) {
        final result = await useCase(
          trip: trip,
          otp: otp,
          timestamp: fixedNow,
        );
        expect(
          result.getLeft().toNullable(),
          isA<ValidationFailure>(),
          reason: 'otp="$otp"',
        );
      }
      expect(repository.verifyCallCount, 0);
    },
  );

  // Rule 13
  test(
    'should keep trip Ongoing and return error when OTP is wrong',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);
      repository.verifyOtpResult = const Left(ValidationFailure('Wrong OTP'));

      final result = await useCase(
        trip: trip,
        otp: '000000',
        timestamp: fixedNow,
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(trip.status, TripStatus.ongoing);
    },
  );

  // Rule 14
  test(
    'should expose wallet credit from the API response on success',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);
      repository.verifyOtpResult = Right(
        CloseTripResult(
          trip: trip.copyWith(
            status: TripStatus.closed,
            completedAt: fixedNow,
            walletCreditAmount: 855,
          ),
          walletCreditAmount: 855,
        ),
      );

      final result = await useCase(
        trip: trip,
        otp: '123456',
        timestamp: fixedNow,
      );

      expect(result.isRight(), isTrue);
      final close = result.getOrElse(
        (_) => CloseTripResult(trip: trip, walletCreditAmount: 0),
      );
      expect(close.walletCreditAmount, 855);
      expect(close.trip.walletCreditAmount, 855);
    },
  );

  // Rule 15
  test(
    'should mark trip Closed on successful OTP verification',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final result = await useCase(
        trip: trip,
        otp: '123456',
        timestamp: fixedNow,
      );

      expect(result.isRight(), isTrue);
      expect(
        result.getOrElse((_) => CloseTripResult(trip: trip, walletCreditAmount: 0))
            .trip
            .status,
        TripStatus.closed,
      );
    },
  );

  // Rule 6
  test(
    'should send only one verify request when called twice while in flight',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);

      final first = useCase(
        trip: trip,
        otp: '123456',
        timestamp: fixedNow,
      );
      final second = useCase(
        trip: trip,
        otp: '123456',
        timestamp: fixedNow,
      );
      await Future.wait([first, second]);

      expect(repository.verifyCallCount, 1);
    },
  );

  // Rule 16
  test(
    'should return NetworkFailure and leave trip Ongoing on network error',
    () async {
      final trip = sampleTrip(status: TripStatus.ongoing);
      repository.verifyOtpResult = const Left(NetworkFailure());

      final result = await useCase(
        trip: trip,
        otp: '123456',
        timestamp: fixedNow,
      );

      expect(result.getLeft().toNullable(), isA<NetworkFailure>());
      expect(trip.status, TripStatus.ongoing);
    },
  );

  test(
    'should reject verify when trip is not Ongoing',
    () async {
      final trip = sampleTrip(status: TripStatus.assigned);

      final result = await useCase(
        trip: trip,
        otp: '123456',
        timestamp: fixedNow,
      );

      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
      expect(repository.verifyCallCount, 0);
    },
  );
}
