import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Starts an Assigned trip with a required selfie. Location is optional.
class StartTripUseCase {
  StartTripUseCase(this._repository);

  final TripRepository _repository;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, Trip>> call({
    required Trip trip,
    required String? selfiePath,
    required DateTime timestamp,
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
    final path = selfiePath?.trim() ?? '';
    if (path.isEmpty) {
      return const Left(ValidationFailure('A selfie is required to start'));
    }

    _inFlight = true;
    try {
      return await _repository.startTrip(
        tripId: trip.id,
        selfiePath: path,
        timestamp: timestamp,
        location: location,
      );
    } finally {
      _inFlight = false;
    }
  }
}
