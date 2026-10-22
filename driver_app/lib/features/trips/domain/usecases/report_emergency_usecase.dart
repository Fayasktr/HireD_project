import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Reports an emergency while the trip is Ongoing.
class ReportEmergencyUseCase {
  ReportEmergencyUseCase(this._repository);

  final TripRepository _repository;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, Unit>> call({
    required Trip trip,
    required EmergencyCategory category,
    TripLocation? location,
  }) async {
    if (_inFlight) {
      return const Left(
        ValidationFailure('Emergency submit already in progress'),
      );
    }
    if (trip.status != TripStatus.ongoing) {
      return const Left(
        ValidationFailure('Emergencies can only be reported while Ongoing'),
      );
    }

    _inFlight = true;
    try {
      return await _repository.reportEmergency(
        tripId: trip.id,
        category: category,
        location: location,
      );
    } finally {
      _inFlight = false;
    }
  }
}
