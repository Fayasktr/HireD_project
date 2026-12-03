/// Evidence kinds for `POST .../evidence/upload-url` (API `evidenceType`).
enum TripEvidenceType {
  startOdometer,
  endOdometer,
  vehicleFront,
  vehicleBack,
  vehicleLeft,
  vehicleRight,
  secondaryVehicleFront,
  secondaryVehicleBack,
  secondaryVehicleLeft,
  secondaryVehicleRight,
  customStep;

  String get apiValue => switch (this) {
        TripEvidenceType.startOdometer => 'START_ODOMETER',
        TripEvidenceType.endOdometer => 'END_ODOMETER',
        TripEvidenceType.vehicleFront => 'VEHICLE_FRONT',
        TripEvidenceType.vehicleBack => 'VEHICLE_BACK',
        TripEvidenceType.vehicleLeft => 'VEHICLE_LEFT',
        TripEvidenceType.vehicleRight => 'VEHICLE_RIGHT',
        TripEvidenceType.secondaryVehicleFront => 'SECONDARY_VEHICLE_FRONT',
        TripEvidenceType.secondaryVehicleBack => 'SECONDARY_VEHICLE_BACK',
        TripEvidenceType.secondaryVehicleLeft => 'SECONDARY_VEHICLE_LEFT',
        TripEvidenceType.secondaryVehicleRight => 'SECONDARY_VEHICLE_RIGHT',
        TripEvidenceType.customStep => 'CUSTOM_STEP',
      };

  static TripEvidenceType? fromApi(String? raw) {
    switch (raw?.toUpperCase()) {
      case 'START_ODOMETER':
        return TripEvidenceType.startOdometer;
      case 'END_ODOMETER':
        return TripEvidenceType.endOdometer;
      case 'VEHICLE_FRONT':
        return TripEvidenceType.vehicleFront;
      case 'VEHICLE_BACK':
        return TripEvidenceType.vehicleBack;
      case 'VEHICLE_LEFT':
        return TripEvidenceType.vehicleLeft;
      case 'VEHICLE_RIGHT':
        return TripEvidenceType.vehicleRight;
      case 'SECONDARY_VEHICLE_FRONT':
        return TripEvidenceType.secondaryVehicleFront;
      case 'SECONDARY_VEHICLE_BACK':
        return TripEvidenceType.secondaryVehicleBack;
      case 'SECONDARY_VEHICLE_LEFT':
        return TripEvidenceType.secondaryVehicleLeft;
      case 'SECONDARY_VEHICLE_RIGHT':
        return TripEvidenceType.secondaryVehicleRight;
      case 'CUSTOM_STEP':
        return TripEvidenceType.customStep;
      default:
        return null;
    }
  }

  /// Allowed `contentType` values for evidence upload-url.
  static const allowedContentTypes = {
    'image/jpeg',
    'image/png',
    'image/webp',
  };
}
