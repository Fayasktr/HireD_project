import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/vehicle_photo_set.dart';

/// Body for `PUT .../closure-evidence` and `POST .../close`.
class CloseTripRequest {
  const CloseTripRequest({
    required this.endOdometerReading,
    required this.endOdometerPhotoPath,
    this.vehiclePhotos,
    this.otp,
    this.gpsDistanceKm,
    this.gpsSignalPoor = false,
    this.driverExplanation,
    this.confirmZeroExpenses = false,
    this.location,
    this.staged = false,
    this.legIndex,
  });

  /// OTP-only (or empty) body for finalizing a trip whose evidence is saved.
  const CloseTripRequest.stagedClose({this.otp, this.legIndex})
      : endOdometerReading = 0,
        endOdometerPhotoPath = '',
        vehiclePhotos = null,
        gpsDistanceKm = null,
        gpsSignalPoor = false,
        driverExplanation = null,
        confirmZeroExpenses = false,
        location = null,
        staged = true;

  final double endOdometerReading;
  final String endOdometerPhotoPath;
  final VehiclePhotoSet? vehiclePhotos;

  /// 6-digit OTP when required by category / `otpRequired`.
  final String? otp;
  final double? gpsDistanceKm;
  final bool gpsSignalPoor;
  final String? driverExplanation;
  final bool confirmZeroExpenses;
  final TripLocation? location;

  /// When true, `POST .../close` sends only `otp` (or `{}` when OTP optional).
  final bool staged;

  /// Vehicle Change leg being closed (1 or 2); null for other trips.
  final int? legIndex;

  Map<String, dynamic> toClosureEvidenceJson() {
    return {
      'endOdometerReading': endOdometerReading,
      'endOdometerPhotoPath': endOdometerPhotoPath,
      if (vehiclePhotos != null) 'vehiclePhotos': vehiclePhotos!.toJson(),
      if (gpsDistanceKm != null) 'gpsDistanceKm': gpsDistanceKm,
      if (gpsSignalPoor) 'gpsSignalPoor': true,
      if (driverExplanation != null && driverExplanation!.trim().isNotEmpty)
        'driverExplanation': driverExplanation!.trim(),
      if (location != null)
        'location': {
          'latitude': location!.latitude,
          'longitude': location!.longitude,
        },
      if (legIndex != null) 'legIndex': legIndex,
    };
  }

  Map<String, dynamic> toStagedCloseJson() {
    final trimmedOtp = otp?.trim();
    return {
      if (trimmedOtp != null && trimmedOtp.isNotEmpty) 'otp': trimmedOtp,
      if (legIndex != null) 'legIndex': legIndex,
    };
  }

  Map<String, dynamic> toJson() {
    if (staged) return toStagedCloseJson();
    return {
      'endOdometerReading': endOdometerReading,
      'endOdometerPhotoPath': endOdometerPhotoPath,
      if (vehiclePhotos != null) 'vehiclePhotos': vehiclePhotos!.toJson(),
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
      if (legIndex != null) 'legIndex': legIndex,
    };
  }
}
