import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/repositories/trip_history_repository.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:fpdart/fpdart.dart';

/// Controllable fake repository for History unit / widget tests.
class FakeTripHistoryRepository implements TripHistoryRepository {
  FakeTripHistoryRepository({
    this.historyResult,
    this.detailsResult,
    this.historyDelay = Duration.zero,
    this.detailsDelay = Duration.zero,
    this.changes,
  });

  Either<Failure, HistoryPage>? historyResult;
  Either<Failure, HistoryTripDetails>? detailsResult;
  Duration historyDelay;
  Duration detailsDelay;
  Stream<void>? changes;

  int historyCallCount = 0;
  int detailsCallCount = 0;
  HistoryFilter? lastFilter;
  HistoryPeriod? lastPeriod;
  String? lastCursor;
  int? lastLimit;
  String? lastDetailsId;

  final List<void Function()> _historyCompleters = [];

  /// Completes a pending delayed history call (for stale-response tests).
  void completePendingHistory() {
    for (final unlock in List.of(_historyCompleters)) {
      unlock();
    }
    _historyCompleters.clear();
  }

  @override
  Future<Either<Failure, HistoryPage>> getHistory({
    required HistoryFilter filter,
    required HistoryPeriod period,
    String? cursor,
    int limit = 20,
  }) async {
    historyCallCount++;
    lastFilter = filter;
    lastPeriod = period;
    lastCursor = cursor;
    lastLimit = limit;

    if (historyDelay > Duration.zero) {
      await Future<void>.delayed(historyDelay);
    }

    return historyResult ??
        Right(HistoryPage(items: const <HistoryTrip>[], nextCursor: null));
  }

  @override
  Future<Either<Failure, HistoryTripDetails>> getTripDetails(
    String tripId,
  ) async {
    detailsCallCount++;
    lastDetailsId = tripId;
    if (detailsDelay > Duration.zero) {
      await Future<void>.delayed(detailsDelay);
    }
    return detailsResult ?? const Left(NotFoundFailure());
  }

  @override
  Stream<void> observeHistoryChanges() => changes ?? const Stream.empty();
}
