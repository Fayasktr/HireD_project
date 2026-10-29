import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history.dart';
import 'package:driver_app/features/history/domain/usecases/observe_trip_history_changes.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:flutter/foundation.dart';

/// Loading phases for the Trip History list.
enum TripHistoryListPhase { initial, loading, loaded, error }

/// List filter, cursor pagination, refresh, and realtime updates.
class TripHistoryListController extends ChangeNotifier {
  TripHistoryListController({
    required GetTripHistory getTripHistory,
    ObserveTripHistoryChanges? observeTripHistoryChanges,
  }) : this._(getTripHistory, observeTripHistoryChanges);

  TripHistoryListController._(this._getTripHistory, this._observe);

  final GetTripHistory _getTripHistory;
  final ObserveTripHistoryChanges? _observe;

  static const int pageSize = 20;

  TripHistoryListPhase _phase = TripHistoryListPhase.initial;
  HistoryFilter _filter = HistoryFilter.all;
  HistoryPeriod _period = HistoryPeriod.thisMonth;
  final List<HistoryTrip> _items = [];
  String? _nextCursor;
  bool _isLoadingMore = false;
  bool _loadMoreError = false;
  bool _refreshFailed = false;
  Failure? _lastFailure;
  int _requestSerial = 0;
  StreamSubscription<void>? _changesSub;

  TripHistoryListPhase get phase => _phase;

  HistoryFilter get filter => _filter;

  HistoryPeriod get period => _period;

  List<HistoryTrip> get items => List.unmodifiable(_items);

  String? get nextCursor => _nextCursor;

  bool get isLoadingMore => _isLoadingMore;

  bool get loadMoreError => _loadMoreError;

  /// True when a refresh failed while trips were already on screen. The list
  /// keeps its last loaded items; cleared by the next successful load.
  bool get refreshFailed => _refreshFailed;

  /// Last first-page failure (network / unauthorized / server).
  Failure? get lastFailure => _lastFailure;

  bool get isNoInternet => _lastFailure is NetworkFailure;

  /// First page load (skeleton).
  Future<void> load() => _fetchFirstPage(showLoading: true);

  /// Pull-to-refresh: replace list from page 1.
  Future<void> refresh() => _fetchFirstPage(showLoading: false);

  Future<void> _fetchFirstPage({required bool showLoading}) async {
    final serial = ++_requestSerial;
    if (showLoading) {
      _phase = TripHistoryListPhase.loading;
      _loadMoreError = false;
      _refreshFailed = false;
      notifyListeners();
    }

    final result = await _getTripHistory(
      filter: _filter,
      period: _period,
      limit: pageSize,
    );

    if (serial != _requestSerial) return;

    result.fold(
      (failure) {
        _lastFailure = failure;
        if (!showLoading && _items.isNotEmpty) {
          // A background refresh failed: keep what the driver is looking at
          // and let the UI show a non-blocking notice instead of wiping it.
          _refreshFailed = true;
          notifyListeners();
          return;
        }
        _phase = TripHistoryListPhase.error;
        _refreshFailed = false;
        _items.clear();
        _nextCursor = null;
        _loadMoreError = false;
        notifyListeners();
      },
      (page) {
        _phase = TripHistoryListPhase.loaded;
        _lastFailure = null;
        _refreshFailed = false;
        _items
          ..clear()
          ..addAll(page.items);
        _nextCursor = page.nextCursor;
        _loadMoreError = false;
        notifyListeners();
      },
    );
  }

  /// Cursor pagination (page size 20).
  Future<void> loadMore() async {
    final cursor = _nextCursor;
    if (cursor == null ||
        _isLoadingMore ||
        _phase != TripHistoryListPhase.loaded) {
      return;
    }

    final serial = _requestSerial;
    _isLoadingMore = true;
    _loadMoreError = false;
    notifyListeners();

    final result = await _getTripHistory(
      filter: _filter,
      period: _period,
      cursor: cursor,
      limit: pageSize,
    );

    if (serial != _requestSerial) {
      _isLoadingMore = false;
      return;
    }

    result.fold(
      (_) {
        _isLoadingMore = false;
        _loadMoreError = true;
        notifyListeners();
      },
      (page) {
        _isLoadingMore = false;
        _loadMoreError = false;
        final seen = _items.map((t) => t.id).toSet();
        for (final trip in page.items) {
          if (seen.add(trip.id)) {
            _items.add(trip);
          }
        }
        _nextCursor = page.nextCursor;
        notifyListeners();
      },
    );
  }

  /// Changing filter resets to page 1 and cancels in-flight requests.
  Future<void> setFilter(HistoryFilter filter) async {
    if (filter == _filter && _phase != TripHistoryListPhase.initial) {
      return;
    }
    _filter = filter;
    notifyListeners();
    await _fetchFirstPage(showLoading: true);
  }

  /// Changing period resets to page 1 and cancels in-flight requests.
  Future<void> setPeriod(HistoryPeriod period) async {
    if (identical(period, _period) && _phase != TripHistoryListPhase.initial) {
      return;
    }
    _period = period;
    notifyListeners();
    await _fetchFirstPage(showLoading: true);
  }

  /// Real-time: insert or update a terminal trip without duplicating.
  void applyRealtimeTrip(HistoryTrip trip) {
    final index = _items.indexWhere((t) => t.id == trip.id);
    if (index >= 0) {
      _items[index] = trip;
      notifyListeners();
      return;
    }
    if (!_matchesCurrentQuery(trip)) return;

    _items.insert(0, trip);
    if (_phase == TripHistoryListPhase.initial ||
        _phase == TripHistoryListPhase.error) {
      _phase = TripHistoryListPhase.loaded;
    }
    notifyListeners();
  }

  bool _matchesCurrentQuery(HistoryTrip trip) {
    if (!_matchesPeriod(trip.endedAt, _period)) return false;
    switch (_filter) {
      case HistoryFilter.all:
        return true;
      case HistoryFilter.completed:
        return trip.outcome == TripOutcome.completed;
      case HistoryFilter.issues:
        return trip.issue != null ||
            trip.outcome == TripOutcome.closedByAdmin ||
            trip.outcome == TripOutcome.missed ||
            trip.outcome == TripOutcome.cancelled;
    }
  }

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

  /// Start listening for history changes while the screen exists.
  void startListening() {
    stopListening();
    final observe = _observe;
    if (observe == null) return;
    _changesSub = observe().listen((_) {
      unawaited(refresh());
    });
  }

  /// Stop listening when the screen is disposed.
  void stopListening() {
    _changesSub?.cancel();
    _changesSub = null;
  }

  @override
  void dispose() {
    stopListening();
    super.dispose();
  }
}
