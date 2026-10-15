import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Returns only Assigned and Ongoing trips for the authenticated driver.
///
/// Driver scoping is owned by `GET /driver/trips` (Bearer token). This use case
/// only hides closed trips from the list UI.
class GetDriverTripsUseCase {
  const GetDriverTripsUseCase(this._repository);

  final TripRepository _repository;

  Future<Either<Failure, List<Trip>>> call() async {
    final result = await _repository.getDriverTrips();
    return result.map(
      (trips) => trips
          .where((t) => t.status != TripStatus.closed)
          .toList(growable: false),
    );
  }
}
