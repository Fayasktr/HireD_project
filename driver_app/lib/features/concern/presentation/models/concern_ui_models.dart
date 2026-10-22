import 'package:driver_app/features/concern/domain/entities/concern_reason.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:flutter/material.dart';

export 'package:driver_app/features/concern/domain/entities/concern_reason.dart';

extension PreTripConcernReasonUiX on PreTripConcernReason {
  String get label => switch (this) {
    PreTripConcernReason.scheduleConflict => ConcernStrings.scheduleConflict,
    PreTripConcernReason.familyEmergency => ConcernStrings.familyEmergency,
    PreTripConcernReason.vehicleIssue => ConcernStrings.vehicleIssue,
    PreTripConcernReason.unableToReachPickup =>
      ConcernStrings.unableToReachPickup,
    PreTripConcernReason.other => ConcernStrings.other,
  };

  IconData get icon => switch (this) {
    PreTripConcernReason.scheduleConflict => Icons.event_busy_outlined,
    PreTripConcernReason.familyEmergency => Icons.people_outline_rounded,
    PreTripConcernReason.vehicleIssue => Icons.directions_car_outlined,
    PreTripConcernReason.unableToReachPickup => Icons.location_off_outlined,
    PreTripConcernReason.other => Icons.more_horiz_rounded,
  };
}

extension EmergencyConcernReasonUiX on EmergencyConcernReason {
  String get label => switch (this) {
    EmergencyConcernReason.accident => ConcernStrings.accident,
    EmergencyConcernReason.flatTire => ConcernStrings.flatTire,
    EmergencyConcernReason.vehicleBreakdown => ConcernStrings.vehicleBreakdown,
    EmergencyConcernReason.medicalEmergency => ConcernStrings.medicalEmergency,
    EmergencyConcernReason.policeIssue => ConcernStrings.policeIssue,
    EmergencyConcernReason.other => ConcernStrings.other,
  };

  IconData get icon => switch (this) {
    EmergencyConcernReason.accident => Icons.warning_amber_rounded,
    EmergencyConcernReason.flatTire => Icons.trip_origin_rounded,
    EmergencyConcernReason.vehicleBreakdown => Icons.build_outlined,
    EmergencyConcernReason.medicalEmergency => Icons.medical_services_outlined,
    EmergencyConcernReason.policeIssue => Icons.local_police_outlined,
    EmergencyConcernReason.other => Icons.more_horiz_rounded,
  };
}
