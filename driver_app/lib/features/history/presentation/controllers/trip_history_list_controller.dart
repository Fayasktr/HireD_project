import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/observe_trip_history_changes.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:flutter/foundation.dart';

/// Loading phases for the Trip History list.
enum TripHistoryListPhase { initial, loading, loaded, error }

/// Phase 2 stub — Phase 3 implements list filter, pagination, and realtime rules.
class TripHistoryListController extends ChangeNotifier {
  TripHistoryListController({
    required GetTripHistory getTripHistory,
    ObserveTripHistoryChanges? observeTripHistoryChanges,
  })  : _getTripHistory = getTripHistory,
        _observeTripHistoryChanges = observeTripHistoryChanges;

  // ignore: unused_field
  final GetTripHistory _getTripHistory;
  // ignore: unused_field
  final ObserveTripHistoryChanges? _observeTripHistoryChanges;

  TripHistoryListPhase get phase => throw UnimplementedError();

  HistoryFilter get filter => throw UnimplementedError();

  HistoryPeriod get period => throw UnimplementedError();

  List<HistoryTrip> get items => throw UnimplementedError();

  String? get nextCursor => throw UnimplementedError();

  bool get isLoadingMore => throw UnimplementedError();

  bool get loadMoreError => throw UnimplementedError();

  /// First page load (skeleton).
  Future<void> load() => throw UnimplementedError();

  /// Pull-to-refresh: replace list from page 1.
  Future<void> refresh() => throw UnimplementedError();

  /// Cursor pagination (page size 20).
  Future<void> loadMore() => throw UnimplementedError();

  /// Changing filter resets to page 1 and cancels in-flight requests.
  Future<void> setFilter(HistoryFilter filter) => throw UnimplementedError();

  /// Changing period resets to page 1 and cancels in-flight requests.
  Future<void> setPeriod(HistoryPeriod period) => throw UnimplementedError();

  /// Real-time: insert or update a terminal trip without duplicating.
  void applyRealtimeTrip(HistoryTrip trip) => throw UnimplementedError();

  /// Start listening for history changes while the screen exists.
  void startListening() => throw UnimplementedError();

  /// Stop listening when the screen is disposed.
  void stopListening() => throw UnimplementedError();
}
