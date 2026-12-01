import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/validators/trip_otp_validator.dart';
import 'package:fpdart/fpdart.dart';

/// Legacy OTP close bridge used by presentation / [TripsInjector] until Phase 3.
///
/// Prefer [CloseTripUseCase] for full odometer / GPS / explanation validation.
/// This use case only validates OTP shape, then forwards a partial close body.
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
    // ignore: avoid_unused_parameter — presentation bridge until Phase 3
    required DateTime timestamp,
    TripLocation? location,
    bool confirmZeroExpenses = false,
    double? endOdometerReading,
    String? endOdometerPhotoPath,
    double? gpsDistanceKm,
    bool gpsSignalPoor = false,
    String? driverExplanation,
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

    final request = CloseTripRequest(
      endOdometerReading: endOdometerReading ??
          trip.endOdometerReading ??
          trip.startOdometerReading ??
          0,
      endOdometerPhotoPath: endOdometerPhotoPath ?? '',
      otp: otp,
      gpsDistanceKm: gpsDistanceKm ?? trip.gpsDistanceKm,
      gpsSignalPoor: gpsSignalPoor,
      driverExplanation: driverExplanation,
      confirmZeroExpenses: confirmZeroExpenses,
      location: location,
    );

    _inFlight = true;
    try {
      return await _repository.closeTrip(tripId: trip.id, request: request);
    } finally {
      _inFlight = false;
    }
  }
}
