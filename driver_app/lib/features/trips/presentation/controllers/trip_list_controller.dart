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
  bool isLoading = false;

  /// True when the currently open trip was reassigned and the UI should leave.
  bool shouldLeaveOpenTrip = false;
  String? leaveOpenTripMessage;

  Future<void> load() async {
    isLoading = true;
    errorMessage = null;
    notifyListeners();

    final result = await _getDriverTrips();
    isLoading = false;

    result.fold(
      (failure) {
        errorMessage = failure.message;
      },
      (loaded) {
        trips = loaded;
        errorMessage = null;
      },
    );
    notifyListeners();
  }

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
