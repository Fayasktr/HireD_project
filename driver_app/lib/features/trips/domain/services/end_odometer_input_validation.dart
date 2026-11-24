import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';

/// Client-side end-odometer sanity check before close (server FR-606 still runs).
class EndOdometerInputValidation {
  EndOdometerInputValidation._();

  /// Relative gap vs planned [distanceKm] that triggers a field error.
  static const double bufferPercent = 50;

  /// Ignore tiny planned distances (same-point / yard moves).
  static const double minPlannedDistanceKm = 0.5;

  static String? validate({
    required double endOdometerReading,
    required double? startOdometerReading,
    required double plannedDistanceKm,
  }) {
    if (startOdometerReading == null) return null;
    if (endOdometerReading < startOdometerReading) {
      return TripsStrings.endOdometerBelowStartError;
    }

    final odometerKm = endOdometerReading - startOdometerReading;
    final planned = plannedDistanceKm.isFinite ? plannedDistanceKm : 0.0;
    if (planned < minPlannedDistanceKm) return null;

    if (odometerKm == 0) {
      return TripsStrings.endOdometerUnchangedError;
    }

    final diffPercent = ((odometerKm - planned).abs() / planned) * 100;
    if (diffPercent > bufferPercent) {
      return TripsStrings.endOdometerFarFromPlanError(
        odometerKm: odometerKm,
        plannedKm: planned,
      );
    }
    return null;
  }
}
