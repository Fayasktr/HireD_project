import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';

/// Client-side end-odometer check before close.
///
/// Rejects end below or equal to start. Empty/non-numeric is handled by the
/// UI parse step before this is called.
class EndOdometerInputValidation {
  EndOdometerInputValidation._();

  static String? validate({
    required double endOdometerReading,
    required double? startOdometerReading,
  }) {
    if (startOdometerReading == null) return null;
    if (endOdometerReading < startOdometerReading) {
      return TripsStrings.endOdometerLowerThanStartError;
    }
    if (endOdometerReading == startOdometerReading) {
      return TripsStrings.endOdometerUnchangedError;
    }
    return null;
  }
}
