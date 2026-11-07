import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/validators/trip_otp_validator.dart';
import 'package:fpdart/fpdart.dart';

/// Verifies the customer OTP and closes an Ongoing trip.
class VerifyTripOtpUseCase {
  VerifyTripOtpUseCase(
    this._repository, {
    this.otpValidator = const TripOtpValidator(),
  });

  final TripRepository _repository;
  final TripOtpValidator otpValidator;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, CloseTripResult>> call({
    required Trip trip,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
    bool confirmZeroExpenses = false,
  }) async {
    if (_inFlight) {
      return const Left(ValidationFailure('Verify already in progress'));
    }
    if (trip.status != TripStatus.ongoing) {
      return const Left(
        ValidationFailure('OTP verify is only allowed while Ongoing'),
      );
    }
    if (!otpValidator.canSubmit(otp)) {
      return const Left(ValidationFailure('OTP must be exactly 6 digits'));
    }

    _inFlight = true;
    try {
      return await _repository.verifyTripOtp(
        tripId: trip.id,
        otp: otp,
        timestamp: timestamp,
        location: location,
        confirmZeroExpenses: confirmZeroExpenses,
      );
    } finally {
      _inFlight = false;
    }
  }
}
