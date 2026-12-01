import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/services/trip_device_location.dart';
import 'package:geolocator/geolocator.dart';

/// One-shot [geolocator] fix for start/close `location` payloads.
class GeolocatorTripDeviceLocation implements TripDeviceLocation {
  @override
  Future<TripDeviceLocationResult> currentPosition() async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        return const TripDeviceLocationResult(gpsSignalPoor: true);
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return const TripDeviceLocationResult(gpsSignalPoor: true);
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 12),
        ),
      );
      return TripDeviceLocationResult(
        location: TripLocation(
          latitude: position.latitude,
          longitude: position.longitude,
        ),
        gpsSignalPoor: position.accuracy > 100,
      );
    } catch (_) {
      // Missing manifest permission, timeout, or plugin failure → treat as poor GPS.
      return const TripDeviceLocationResult(gpsSignalPoor: true);
    }
  }
}
