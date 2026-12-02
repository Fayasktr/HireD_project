import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/presentation/notifications_navigation.dart';
import 'package:flutter_test/flutter_test.dart';

DriverNotification _n(String type) => DriverNotification(
      id: 'n1',
      title: 't',
      body: 'b',
      type: type,
      data: const {},
      isRead: false,
      createdAt: DateTime.utc(2026, 12, 2),
    );

void main() {
  group('NotificationNavigation.destinationFor', () {
    test('trip events go to Trips', () {
      for (final type in [
        'TRIP_ASSIGNED',
        'TRIP_REASSIGNED',
        'TRIP_PRESTART_EDITED',
        'TRIP_ACTIVE_EDITED',
        'TRIP_STATUS_UPDATED',
      ]) {
        expect(
          NotificationNavigation.destinationFor(_n(type)),
          NotificationDestination.trips,
          reason: type,
        );
      }
    });

    test('availability and leave events go to Availability', () {
      for (final type in [
        'DAILY_AVAILABILITY_PROMPT',
        'LEAVE_APPROVED',
        'LEAVE_REJECTED',
      ]) {
        expect(
          NotificationNavigation.destinationFor(_n(type)),
          NotificationDestination.availability,
          reason: type,
        );
      }
    });

    test('payout events go to Earnings', () {
      expect(
        NotificationNavigation.destinationFor(_n('PAYOUT_CREDITED')),
        NotificationDestination.earnings,
      );
    });

    test('document, bank and account events go to Profile', () {
      for (final type in [
        'DOCUMENT_REJECTED',
        'DOCUMENTS_REJECTED',
        'BANK_REJECTED',
        'BANK_DOCUMENT_REJECTED',
        'ACCOUNT_ACTIVATED',
        'ACCOUNT_SUSPENDED',
      ]) {
        expect(
          NotificationNavigation.destinationFor(_n(type)),
          NotificationDestination.profile,
          reason: type,
        );
      }
    });

    test('general and unknown types do not navigate', () {
      expect(
        NotificationNavigation.destinationFor(_n('GENERAL')),
        NotificationDestination.none,
      );
      expect(
        NotificationNavigation.destinationFor(_n('SOMETHING_NEW')),
        NotificationDestination.none,
      );
    });
  });
}
