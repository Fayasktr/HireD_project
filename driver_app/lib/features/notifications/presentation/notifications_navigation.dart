import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';

/// Where a notification tap should take the driver (existing backend types).
enum NotificationDestination { trips, availability, earnings, profile, none }

/// Maps backend `data.type` values to app destinations. No new types.
class NotificationNavigation {
  const NotificationNavigation._();

  static NotificationDestination destinationFor(DriverNotification n) {
    switch (n.type) {
      case 'TRIP_ASSIGNED':
      case 'TRIP_REASSIGNED':
      case 'TRIP_PRESTART_EDITED':
      case 'TRIP_ACTIVE_EDITED':
      case 'TRIP_STATUS_UPDATED':
        return NotificationDestination.trips;
      case 'DAILY_AVAILABILITY_PROMPT':
      case 'LEAVE_APPROVED':
      case 'LEAVE_REJECTED':
        return NotificationDestination.availability;
      case 'PAYOUT_CREDITED':
        return NotificationDestination.earnings;
      case 'DOCUMENT_REJECTED':
      case 'DOCUMENTS_REJECTED':
      case 'BANK_REJECTED':
      case 'BANK_DOCUMENT_REJECTED':
      case 'ACCOUNT_ACTIVATED':
      case 'ACCOUNT_SUSPENDED':
        return NotificationDestination.profile;
      default:
        return NotificationDestination.none;
    }
  }
}
