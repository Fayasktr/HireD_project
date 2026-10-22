import 'package:driver_app/features/history/domain/repositories/trip_history_repository.dart';

/// Phase 1 stub — returns the repository's empty change stream.
class ObserveTripHistoryChanges {
  const ObserveTripHistoryChanges(this._repository);

  final TripHistoryRepository _repository;

  Stream<void> call() => _repository.observeHistoryChanges();
}
