import 'package:driver_app/features/trips/domain/entities/trip_location.dart';

/// Body for `POST .../trips/:tripId/close` (no close selfie in Phase 1+).
class CloseTripRequest {
  const CloseTripRequest({
    required this.endOdometerReading,
    required this.endOdometerPhotoPath,
    this.otp,
    this.gpsDistanceKm,
    this.gpsSignalPoor = false,
    this.driverExplanation,
    this.confirmZeroExpenses = false,
    this.location,
  });

  final double endOdometerReading;
  final String endOdometerPhotoPath;

  /// 6-digit OTP when required by category / `otpRequired`.
  final String? otp;
  final double? gpsDistanceKm;
  final bool gpsSignalPoor;
  final String? driverExplanation;
  final bool confirmZeroExpenses;
  final TripLocation? location;

  Map<String, dynamic> toJson() {
    return {
      'endOdometerReading': endOdometerReading,
      'endOdometerPhotoPath': endOdometerPhotoPath,
      if (otp != null) 'otp': otp,
      if (gpsDistanceKm != null) 'gpsDistanceKm': gpsDistanceKm,
      if (gpsSignalPoor) 'gpsSignalPoor': true,
      if (driverExplanation != null) 'driverExplanation': driverExplanation,
      if (confirmZeroExpenses) 'confirmZeroExpenses': true,
      if (location != null)
        'location': {
          'latitude': location!.latitude,
          'longitude': location!.longitude,
        },
    };
  }
}
