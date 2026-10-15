import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/repositories/trip_history_repository.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:fpdart/fpdart.dart';

class GetTripHistory {
  const GetTripHistory(this._repository);

  final TripHistoryRepository _repository;

  Future<Either<Failure, HistoryPage>> call({
    required HistoryFilter filter,
    required HistoryPeriod period,
    String? cursor,
    int limit = 20,
  }) {
    return _repository.getHistory(
      filter: filter,
      period: period,
      cursor: cursor,
      limit: limit,
    );
  }
}
