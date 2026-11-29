import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/data/cache/trips_list_cache.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:flutter/foundation.dart';

/// Trips-list state: load, filter, and realtime updates.
class TripListController extends ChangeNotifier {
  TripListController(this._getDriverTrips);

  final GetDriverTripsUseCase _getDriverTrips;

  List<Trip> trips = const [];
  String? errorMessage;

  /// The failure behind [errorMessage], so the UI can tell offline from other
  /// errors. `null` when the last load succeeded.
  Failure? lastFailure;
  bool isLoading = false;

  /// True when the currently open trip was reassigned and the UI should leave.
  bool shouldLeaveOpenTrip = false;
  String? leaveOpenTripMessage;

  /// True when the last load failed because the device is offline.
  bool get isNoInternet => lastFailure is NetworkFailure;

  Future<void> load() async {
    // Stale-while-revalidate: show Hive cache immediately when empty.
    if (trips.isEmpty) {
      final cached = _readCacheQuietly();
      if (cached.isNotEmpty) {
        trips = cached;
        notifyListeners();
      }
    }

    isLoading = true;
    errorMessage = null;
    lastFailure = null;
    notifyListeners();

    final result = await _getDriverTrips();
    isLoading = false;

    result.fold(
      (failure) {
        if (trips.isNotEmpty && failure is NetworkFailure) {
          // Keep cached trips; surface soft error.
          errorMessage = failure.message;
          lastFailure = failure;
        } else {
          errorMessage = failure.message;
          lastFailure = failure;
        }
      },
      (loaded) {
        trips = loaded;
        errorMessage = null;
        lastFailure = null;
      },
    );
    notifyListeners();
  }

  List<Trip> _readCacheQuietly() => TripsListCache.readTrips();

  /// Applies a realtime trip update (new assignment, status change, reassign).
  void applyRealtimeTripUpdate(Trip updated) {
    if (updated.status == TripStatus.closed) {
      trips = trips.where((t) => t.id != updated.id).toList(growable: false);
      notifyListeners();
      return;
    }

    final index = trips.indexWhere((t) => t.id == updated.id);
    if (index < 0) {
      trips = [...trips, updated];
    } else {
      final next = List<Trip>.from(trips);
      next[index] = updated;
      trips = next;
    }
    notifyListeners();
  }

  /// Called when the server removes a trip (reassigned away from this driver).
  void applyTripRemoved({
    required String tripId,
    required String? currentlyViewingTripId,
  }) {
    trips = trips.where((t) => t.id != tripId).toList(growable: false);

    if (currentlyViewingTripId != null && currentlyViewingTripId == tripId) {
      shouldLeaveOpenTrip = true;
      leaveOpenTripMessage =
          'This trip was reassigned. Returning to your trips list.';
    } else {
      shouldLeaveOpenTrip = false;
      leaveOpenTripMessage = null;
    }
    notifyListeners();
  }
}
