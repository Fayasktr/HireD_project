import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/validators/start_trip_payload_validator.dart';
import 'package:fpdart/fpdart.dart';

/// Starts an Assigned trip with category evidence. Selfie is optional.
///
/// Prefer [request]. Legacy named args (`selfiePath` / `timestamp` / `location`)
/// remain so presentation compiles until Phase 3 wires the full start flow.
class StartTripUseCase {
  StartTripUseCase(
    this._repository, {
    this.payloadValidator = const StartTripPayloadValidator(),
  });

  final TripRepository _repository;
  final StartTripPayloadValidator payloadValidator;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, Trip>> call({
    required Trip trip,
    StartTripRequest? request,
    String? selfiePath,
    // ignore: avoid_unused_parameter — presentation bridge until Phase 3
    DateTime? timestamp,
    TripLocation? location,
  }) async {
    if (_inFlight) {
      return const Left(ValidationFailure('Start already in progress'));
    }
    if (trip.status != TripStatus.assigned) {
      return const Left(
        ValidationFailure('Start trip is only allowed when Assigned'),
      );
    }

    final resolved = request ??
        StartTripRequest(
          selfiePath: selfiePath,
          startOdometerReading: 0,
          startOdometerPhotoPath: '',
          location: location,
        );

    final validationError = payloadValidator.validate(trip, resolved);
    if (validationError != null) {
      return Left(ValidationFailure(validationError));
    }

    _inFlight = true;
    try {
      return await _repository.startTrip(tripId: trip.id, request: resolved);
    } finally {
      _inFlight = false;
    }
  }
}
