/// FCM `data.type` values for availability / leave.
enum AvailabilityNotificationKind {
  dailyPrompt,
  leaveApproved,
  leaveRejected,
  unknown,
}

/// Maps FCM data payloads to availability notification kinds.
class AvailabilityNotificationRouter {
  const AvailabilityNotificationRouter._();

  static AvailabilityNotificationKind classify(Map<String, dynamic> data) {
    final type = data['type']?.toString();
    switch (type) {
      case 'DAILY_AVAILABILITY_PROMPT':
        return AvailabilityNotificationKind.dailyPrompt;
      case 'LEAVE_APPROVED':
        return AvailabilityNotificationKind.leaveApproved;
      case 'LEAVE_REJECTED':
        return AvailabilityNotificationKind.leaveRejected;
      default:
        return AvailabilityNotificationKind.unknown;
    }
  }
}
