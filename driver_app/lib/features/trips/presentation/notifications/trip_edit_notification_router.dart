/// FCM `data.type` values for trip edit / reassignment pushes.
enum TripEditNotificationKind {
  prestartEdited,
  activeEdited,
  reassigned,
  unknown,
}

/// Maps FCM data payloads to trip-edit notification kinds (FR-1101).
class TripEditNotificationRouter {
  const TripEditNotificationRouter._();

  static TripEditNotificationKind classify(Map<String, dynamic> data) {
    final type = data['type']?.toString();
    switch (type) {
      case 'TRIP_PRESTART_EDITED':
        return TripEditNotificationKind.prestartEdited;
      case 'TRIP_ACTIVE_EDITED':
        return TripEditNotificationKind.activeEdited;
      case 'TRIP_REASSIGNED':
        return TripEditNotificationKind.reassigned;
      default:
        return TripEditNotificationKind.unknown;
    }
  }
}
