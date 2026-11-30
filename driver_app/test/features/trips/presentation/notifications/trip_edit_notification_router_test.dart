import 'package:driver_app/features/trips/presentation/notifications/trip_edit_notification_router.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('TripEditNotificationRouter', () {
    test('classifies pre-start edit', () {
      expect(
        TripEditNotificationRouter.classify({'type': 'TRIP_PRESTART_EDITED'}),
        TripEditNotificationKind.prestartEdited,
      );
    });

    test('classifies active edit', () {
      expect(
        TripEditNotificationRouter.classify({'type': 'TRIP_ACTIVE_EDITED'}),
        TripEditNotificationKind.activeEdited,
      );
    });

    test('classifies reassignment', () {
      expect(
        TripEditNotificationRouter.classify({'type': 'TRIP_REASSIGNED'}),
        TripEditNotificationKind.reassigned,
      );
    });

    test('unknown type is unknown', () {
      expect(
        TripEditNotificationRouter.classify({'type': 'SOMETHING_ELSE'}),
        TripEditNotificationKind.unknown,
      );
      expect(
        TripEditNotificationRouter.classify(const {}),
        TripEditNotificationKind.unknown,
      );
    });
  });
}
