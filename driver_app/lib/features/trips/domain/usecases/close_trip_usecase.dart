import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/validators/close_trip_payload_validator.dart';
import 'package:fpdart/fpdart.dart';

/// Closes an Ongoing trip with Phase 2 odometer / OTP / GPS evidence.
class CloseTripUseCase {
  CloseTripUseCase(
    this._repository, {
    this.payloadValidator = const CloseTripPayloadValidator(),
  });

  final TripRepository _repository;
  final CloseTripPayloadValidator payloadValidator;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, CloseTripResult>> call({
    required Trip trip,
    required CloseTripRequest request,
    double? startOdometerReading,
  }) async {
    if (_inFlight) {
      return const Left(ValidationFailure('Close already in progress'));
    }
    if (trip.status != TripStatus.ongoing) {
      return const Left(
        ValidationFailure('Close trip is only allowed while Ongoing'),
      );
    }
    final payloadError = payloadValidator.validate(
      trip,
      request,
      startOdometerReading: startOdometerReading,
    );
    if (payloadError != null) {
      return Left(ValidationFailure(payloadError));
    }

    _inFlight = true;
    try {
      return await _repository.closeTrip(tripId: trip.id, request: request);
    } finally {
      _inFlight = false;
    }
  }
}
