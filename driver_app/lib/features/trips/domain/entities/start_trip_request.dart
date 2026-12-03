import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/handover_checklist.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/vehicle_photo_set.dart';

/// Body for `POST .../trips/:tripId/start` (Phase 1+ category contract).
class StartTripRequest {
  const StartTripRequest({
    required this.startOdometerReading,
    required this.startOdometerPhotoPath,
    this.selfiePath,
    this.vehiclePhotos,
    this.secondaryVehiclePhotos,
    this.handoverChecklist,
    this.customChecklistItems,
    this.location,
    this.legIndex,
  });

  /// Optional — Phase 1 drops mandatory start selfie.
  final String? selfiePath;
  final double startOdometerReading;
  final String startOdometerPhotoPath;
  final VehiclePhotoSet? vehiclePhotos;
  final VehiclePhotoSet? secondaryVehiclePhotos;
  final HandoverChecklist? handoverChecklist;
  final List<CustomChecklistItemCompletion>? customChecklistItems;
  final TripLocation? location;

  /// Vehicle Change leg being started (1 or 2); null for other trips.
  final int? legIndex;

  Map<String, dynamic> toJson() {
    return {
      if (selfiePath != null && selfiePath!.trim().isNotEmpty)
        'selfiePath': selfiePath,
      'startOdometerReading': startOdometerReading,
      'startOdometerPhotoPath': startOdometerPhotoPath,
      if (vehiclePhotos != null) 'vehiclePhotos': vehiclePhotos!.toJson(),
      if (secondaryVehiclePhotos != null)
        'secondaryVehiclePhotos': secondaryVehiclePhotos!.toJson(),
      if (handoverChecklist != null)
        'handoverChecklist': handoverChecklist!.toJson(),
      if (customChecklistItems != null)
        'customChecklistItems':
            customChecklistItems!.map((e) => e.toJson()).toList(),
      if (location != null)
        'location': {
          'latitude': location!.latitude,
          'longitude': location!.longitude,
        },
      if (legIndex != null) 'legIndex': legIndex,
    };
  }
}
