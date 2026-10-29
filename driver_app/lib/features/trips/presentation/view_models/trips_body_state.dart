import 'package:driver_app/core/error/failures.dart';

/// Which body the Trips list area shows. One value at a time so the UI can
/// cross-fade between them and tests can cover every branch.
enum TripsBodyState {
  /// First load, nothing to show yet.
  loading,

  /// Load failed and there is nothing cached to fall back on.
  error,

  /// Loaded, but the current filter has no trips.
  empty,

  /// Trips to show (possibly with a non-blocking refresh error banner).
  content,
}

/// Inputs → [TripsBodyState]. Pure and side-effect free.
class TripsBodyResolver {
  const TripsBodyResolver._();

  static TripsBodyState resolve({
    required bool isLoading,
    required bool bootstrapped,
    required String? errorMessage,
    required bool hasAnyTrips,
    required bool hasVisibleTrips,
  }) {
    if (isLoading && !bootstrapped) return TripsBodyState.loading;
    if (errorMessage != null && !hasAnyTrips) return TripsBodyState.error;
    if (!hasVisibleTrips) return TripsBodyState.empty;
    return TripsBodyState.content;
  }

  /// True when a refresh failed but cached trips are still on screen.
  static bool showsStaleBanner({
    required String? errorMessage,
    required bool hasAnyTrips,
    required bool isLoading,
  }) =>
      errorMessage != null && hasAnyTrips && !isLoading;

  /// Icon-agnostic error kind for copy selection.
  static TripsErrorKind errorKind(Failure? failure) {
    if (failure is NetworkFailure) return TripsErrorKind.noInternet;
    if (failure is UnauthorizedFailure) return TripsErrorKind.unauthorized;
    return TripsErrorKind.generic;
  }
}

enum TripsErrorKind { noInternet, unauthorized, generic }
