import 'package:driver_app/core/error/failures.dart';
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

/// Load-by-id, optional list summary header, and stale-response protection.
class TripHistoryDetailsController extends ChangeNotifier {
  TripHistoryDetailsController({
    required GetTripHistoryDetails getTripHistoryDetails,
  }) : this._(getTripHistoryDetails);

  TripHistoryDetailsController._(this._getTripHistoryDetails);

  final GetTripHistoryDetails _getTripHistoryDetails;

  TripHistoryDetailsPhase _phase = TripHistoryDetailsPhase.loading;
  TripDetailsViewModel? _viewModel;
  String? _tripId;
  int _requestSerial = 0;

  TripHistoryDetailsPhase get phase => _phase;

  TripDetailsViewModel? get viewModel => _viewModel;

  /// Load details. Optional [listSummary] paints the header immediately.
  Future<void> load({
    required String tripId,
    HistoryTrip? listSummary,
  }) async {
    _tripId = tripId;
    final serial = ++_requestSerial;

    if (listSummary != null) {
      _viewModel = TripDetailsViewModel.fromListSummary(listSummary);
    } else {
      _viewModel = null;
    }
    _phase = TripHistoryDetailsPhase.loading;
    notifyListeners();

    final result = await _getTripHistoryDetails(tripId);

    if (serial != _requestSerial) return;

    result.fold(
      (failure) {
        _phase = _mapFailure(failure);
        notifyListeners();
      },
      (details) {
        _viewModel = TripDetailsViewModel.fromDetails(details);
        _phase = TripHistoryDetailsPhase.loaded;
        notifyListeners();
      },
    );
  }

  Future<void> retry() async {
    final id = _tripId;
    if (id == null) return;
    await load(tripId: id);
  }

  TripHistoryDetailsPhase _mapFailure(Failure failure) {
    if (failure is NotFoundFailure) {
      return TripHistoryDetailsPhase.notFound;
    }
    if (failure is NetworkFailure) {
      return TripHistoryDetailsPhase.noInternet;
    }
    return TripHistoryDetailsPhase.error;
  }
}
