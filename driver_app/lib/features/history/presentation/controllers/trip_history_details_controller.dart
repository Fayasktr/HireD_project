import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:flutter/foundation.dart';

/// Loading phases for Trip History details.
enum TripHistoryDetailsPhase {
  loading,
  loaded,
  error,
  notFound,
  noInternet,
}

/// Phase 2 stub — Phase 3 implements load-by-id, stale ignore, and state mapping.
class TripHistoryDetailsController extends ChangeNotifier {
  TripHistoryDetailsController({
    required GetTripHistoryDetails getTripHistoryDetails,
  }) : _getTripHistoryDetails = getTripHistoryDetails;

  // ignore: unused_field
  final GetTripHistoryDetails _getTripHistoryDetails;

  TripHistoryDetailsPhase get phase => throw UnimplementedError();

  TripDetailsViewModel? get viewModel => throw UnimplementedError();

  /// Load details. Optional [listSummary] paints the header immediately.
  Future<void> load({
    required String tripId,
    HistoryTrip? listSummary,
  }) =>
      throw UnimplementedError();

  Future<void> retry() => throw UnimplementedError();
}
