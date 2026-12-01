import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/services/trip_evidence_requirements.dart';
import 'package:driver_app/features/trips/domain/validators/close_trip_payload_validator.dart';
import 'package:fpdart/fpdart.dart';

/// Submits the complete closure evidence set (`PUT .../closure-evidence`).
class SubmitClosureEvidenceUseCase {
  SubmitClosureEvidenceUseCase(
    this._repository, {
    this.payloadValidator = const CloseTripPayloadValidator(),
  });

  final TripRepository _repository;
  final CloseTripPayloadValidator payloadValidator;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, Unit>> call({
    required Trip trip,
    required CloseTripRequest request,
    double? startOdometerReading,
  }) async {
    if (_inFlight) {
      return const Left(
        ValidationFailure('Closure evidence upload already in progress'),
      );
    }
    if (trip.status != TripStatus.ongoing) {
      return const Left(
        ValidationFailure('Closure evidence is only allowed while Ongoing'),
      );
    }
    final error = payloadValidator.validateEvidence(
      trip,
      request,
      startOdometerReading: startOdometerReading,
    );
    if (error != null) {
      return Left(ValidationFailure(error));
    }
    final reqs = TripEvidenceRequirements.forTrip(trip);
    if (reqs.requiresCloseVehiclePhotos &&
        (request.vehiclePhotos == null || !request.vehiclePhotos!.isComplete)) {
      return const Left(
        ValidationFailure(
          'Vehicle photos (front, back, left, right) are required',
        ),
      );
    }

    _inFlight = true;
    try {
      return await _repository.submitClosureEvidence(
        tripId: trip.id,
        request: request,
      );
    } finally {
      _inFlight = false;
    }
  }
}
