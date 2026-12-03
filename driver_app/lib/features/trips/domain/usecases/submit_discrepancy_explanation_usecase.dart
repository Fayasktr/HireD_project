import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/services/odometer_gps_cross_check.dart';
import 'package:fpdart/fpdart.dart';

/// Submits Step 2 driver explanation after a flagged close.
class SubmitDiscrepancyExplanationUseCase {
  SubmitDiscrepancyExplanationUseCase(this._repository);

  final TripRepository _repository;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, DiscrepancyExplanationResult>> call({
    required String tripId,
    required String driverExplanation,
  }) async {
    if (_inFlight) {
      return const Left(ValidationFailure('Explanation submit already in progress'));
    }
    if (!OdometerGpsCrossCheck.isExplanationValid(driverExplanation)) {
      return const Left(
        ValidationFailure(
          'Driver explanation must be between 10 and 1000 characters',
        ),
      );
    }

    _inFlight = true;
    try {
      return await _repository.submitDiscrepancyExplanation(
        tripId: tripId,
        driverExplanation: driverExplanation.trim(),
      );
    } finally {
      _inFlight = false;
    }
  }
}
