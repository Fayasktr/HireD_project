import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:fpdart/fpdart.dart';

abstract class TripHistoryRepository {
  Future<Either<Failure, HistoryPage>> getHistory({
    required HistoryFilter filter,
    required HistoryPeriod period,
    String? cursor,
    int limit = 20,
  });

  Future<Either<Failure, HistoryTripDetails>> getTripDetails(String tripId);

  /// Emits when a trip becomes terminal or an existing history item changes.
  /// Phase 1: empty stream stub until WebSocket is wired.
  Stream<void> observeHistoryChanges();
}
