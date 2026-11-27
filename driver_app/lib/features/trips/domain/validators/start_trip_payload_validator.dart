import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_evidence_requirements.dart';

/// Client-side start payload rules before calling the repository.
class StartTripPayloadValidator {
  const StartTripPayloadValidator();

  static const int maxOdometerDecimals = 2;

  /// Returns a human-readable error, or null when valid.
  String? validate(Trip trip, StartTripRequest request) {
    final reqs = TripEvidenceRequirements.forTrip(trip);

    if (!_odometerReadingOk(request.startOdometerReading)) {
      return 'Start odometer must be >= 0 with at most 2 decimal places';
    }
    if (request.startOdometerPhotoPath.trim().isEmpty) {
      return 'Start odometer photo is required';
    }

    if (reqs.requiresVehiclePhotos) {
      final photos = request.vehiclePhotos;
      if (photos == null || !photos.isComplete) {
        return 'Vehicle photos (front, back, left, right) are required';
      }
    } else if (request.vehiclePhotos != null) {
      // OTHER_WORKS: vehicle photos are not required; ignore if sent empty.
    }

    if (reqs.requiresSecondaryVehiclePhotos) {
      final secondary = request.secondaryVehiclePhotos;
      if (secondary == null || !secondary.isComplete) {
        return 'Secondary vehicle photos are required';
      }
    }

    if (reqs.requiresHandoverChecklist) {
      final handover = request.handoverChecklist;
      if (handover == null || !handover.keyHandoverConfirmed) {
        return 'Key handover must be confirmed';
      }
    }

    if (reqs.requiresCustomChecklist) {
      final error = _customChecklistError(
        config: trip.customChecklistConfig,
        completions: request.customChecklistItems,
      );
      if (error != null) return error;
    }

    return null;
  }

  bool _odometerReadingOk(double value) {
    if (value < 0) return false;
    final scaled = value * 100;
    return (scaled - scaled.roundToDouble()).abs() < 1e-9;
  }

  String? _customChecklistError({
    required List<CustomChecklistConfigItem>? config,
    required List<CustomChecklistItemCompletion>? completions,
  }) {
    final requiredIds = (config ?? const [])
        .where((c) => c.required)
        .map((c) => c.id)
        .where((id) => id.isNotEmpty)
        .toSet();

    if (requiredIds.isEmpty) {
      return null;
    }
    if (completions == null) {
      return 'Custom checklist items are required';
    }

    final byId = {
      for (final item in completions) item.id: item,
    };
    for (final id in requiredIds) {
      final row = byId[id];
      if (row == null || !row.completed) {
        return 'All required checklist items must be completed';
      }
    }
    return null;
  }
}
