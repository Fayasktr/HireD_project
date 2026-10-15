import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/data/dummy/trip_history_details_dummy_data.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/repositories/trip_history_repository.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:fpdart/fpdart.dart';

/// PHASE1-DUMMY — in-memory repository backed by [TripHistoryDetailsDummyData].
class FakeTripHistoryRepository implements TripHistoryRepository {
  const FakeTripHistoryRepository({
    this.artificialDelay = const Duration(milliseconds: 400),
  });

  final Duration artificialDelay;

  @override
  Future<Either<Failure, HistoryPage>> getHistory({
    required HistoryFilter filter,
    required HistoryPeriod period,
    String? cursor,
    int limit = 20,
  }) async {
    await Future<void>.delayed(artificialDelay);

    var items = List<HistoryTrip>.from(
      TripHistoryDetailsDummyData.asListSummaries(),
    );

    items = items.where((t) => _matchesPeriod(t.endedAt, period)).toList();

    switch (filter) {
      case HistoryFilter.all:
        break;
      case HistoryFilter.completed:
        items = items
            .where((t) => t.outcome == TripOutcome.completed)
            .toList();
      case HistoryFilter.issues:
        items = items
            .where(
              (t) =>
                  t.issue != null ||
                  t.outcome == TripOutcome.closedByAdmin ||
                  t.outcome == TripOutcome.missed ||
                  t.outcome == TripOutcome.cancelled,
            )
            .toList();
    }

    items.sort((a, b) {
      final byEnded = b.endedAt.compareTo(a.endedAt);
      if (byEnded != 0) return byEnded;
      return b.id.compareTo(a.id);
    });

    final start = cursor == null ? 0 : items.indexWhere((t) => t.id == cursor) + 1;
    final safeStart = start < 0 ? 0 : start;
    final pageItems = items.skip(safeStart).take(limit).toList(growable: false);
    final next = safeStart + pageItems.length < items.length
        ? pageItems.last.id
        : null;

    return Right(HistoryPage(items: pageItems, nextCursor: next));
  }

  @override
  Future<Either<Failure, HistoryTripDetails>> getTripDetails(
    String tripId,
  ) async {
    await Future<void>.delayed(artificialDelay);
    final details = TripHistoryDetailsDummyData.byId(tripId);
    if (details == null) {
      return const Left(NotFoundFailure());
    }
    return Right(details);
  }

  @override
  Stream<void> observeHistoryChanges() => const Stream.empty();

  bool _matchesPeriod(DateTime endedAt, HistoryPeriod period) {
    final local = endedAt.toLocal();
    final now = DateTime.now();
    switch (period) {
      case ThisMonthPeriod():
        return local.year == now.year && local.month == now.month;
      case LastMonthPeriod():
        final last = DateTime(now.year, now.month - 1, 1);
        return local.year == last.year && local.month == last.month;
      case MonthPeriod(:final year, :final month):
        return local.year == year && local.month == month;
      case AllTimePeriod():
        return true;
    }
  }
}
