import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/repositories/trip_history_repository.dart';
import 'package:fpdart/fpdart.dart';

class GetTripHistoryDetails {
  const GetTripHistoryDetails(this._repository);

  final TripHistoryRepository _repository;

  Future<Either<Failure, HistoryTripDetails>> call(String tripId) {
    final id = tripId.trim();
    if (id.isEmpty) {
      return Future.value(
        const Left(ValidationFailure('Trip id is required')),
      );
    }
    return _repository.getTripDetails(id);
  }
}
