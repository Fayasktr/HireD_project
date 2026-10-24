/// Pre-trip concern reasons (API codes).
enum PreTripConcernReason {
  scheduleConflict,
  familyEmergency,
  vehicleIssue,
  unableToReachPickup,
  other,
}

/// Emergency concern reasons (API codes).
enum EmergencyConcernReason {
  accident,
  flatTire,
  vehicleBreakdown,
  medicalEmergency,
  policeIssue,
  other,
}

extension PreTripConcernReasonApiX on PreTripConcernReason {
  String get apiValue => switch (this) {
    PreTripConcernReason.scheduleConflict => 'SCHEDULE_CONFLICT',
    PreTripConcernReason.familyEmergency => 'FAMILY_EMERGENCY',
    PreTripConcernReason.vehicleIssue => 'VEHICLE_ISSUE',
    PreTripConcernReason.unableToReachPickup => 'UNABLE_TO_REACH_PICKUP',
    PreTripConcernReason.other => 'OTHER',
  };
}

extension EmergencyConcernReasonApiX on EmergencyConcernReason {
  String get apiValue => switch (this) {
    EmergencyConcernReason.accident => 'ACCIDENT',
    EmergencyConcernReason.flatTire => 'FLAT_TIRE',
    EmergencyConcernReason.vehicleBreakdown => 'VEHICLE_BREAKDOWN',
    EmergencyConcernReason.medicalEmergency => 'MEDICAL_EMERGENCY',
    EmergencyConcernReason.policeIssue => 'POLICE_ISSUE',
    EmergencyConcernReason.other => 'OTHER',
  };
}
