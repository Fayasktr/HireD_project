import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Returns only Assigned and Ongoing trips for the current driver.
class GetDriverTripsUseCase {
  const GetDriverTripsUseCase(
    this._repository, {
    this.currentDriverId = 'driver-1',
  });

  final TripRepository _repository;

  /// Authenticated driver id used to enforce rule 18.
  final String currentDriverId;

  Future<Either<Failure, List<Trip>>> call() async {
    final result = await _repository.getDriverTrips();
    return result.map(
      (trips) => trips
          .where((t) => t.driverId == currentDriverId)
          .where((t) => t.status != TripStatus.closed)
          .toList(growable: false),
    );
  }
}
