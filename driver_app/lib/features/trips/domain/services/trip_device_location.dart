import 'package:driver_app/features/trips/domain/entities/trip_location.dart';

/// Port for a one-shot device GPS fix (start/close only — no tracking).
abstract class TripDeviceLocation {
  Future<TripDeviceLocationResult> currentPosition();
}

class TripDeviceLocationResult {
  const TripDeviceLocationResult({
    this.location,
    this.gpsSignalPoor = false,
  });

  final TripLocation? location;
  final bool gpsSignalPoor;
}
