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
    final items = (config ?? const [])
        .where((c) => c.id.isNotEmpty)
        .toList(growable: false);
    if (items.isEmpty) {
      return null;
    }

    final hasRequired = items.any((c) => c.required);
    if (completions == null) {
      return hasRequired ? 'Custom checklist items are required' : null;
    }

    final byId = {
      for (final item in completions) item.id: item,
    };

    for (final cfg in items) {
      final row = byId[cfg.id];
      if (cfg.required && (row == null || !row.completed)) {
        return 'All required checklist items must be completed';
      }
      if (row == null || !row.completed) continue;

      switch (cfg.type) {
        case CustomChecklistItemType.checkbox:
          break;
        case CustomChecklistItemType.photo:
          if (row.photoPath == null || row.photoPath!.trim().isEmpty) {
            return 'Upload a photo for checklist item "${cfg.label}"';
          }
        case CustomChecklistItemType.number:
          final val = row.value;
          if (val is! num || !val.isFinite) {
            return 'Enter a valid number for checklist item "${cfg.label}"';
          }
        case CustomChecklistItemType.text:
          final val = row.value;
          if (val is! String || val.trim().isEmpty) {
            return 'Enter details for checklist item "${cfg.label}"';
          }
      }
    }
    return null;
  }
}
