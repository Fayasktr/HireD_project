import 'package:driver_app/features/availability/presentation/prompt/availability_notification_router.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('AvailabilityNotificationRouter.classify', () {
    test('should classify daily availability prompt', () {
      expect(
        AvailabilityNotificationRouter.classify({
          'type': 'DAILY_AVAILABILITY_PROMPT',
          'forDate': '2026-11-24',
        }),
        AvailabilityNotificationKind.dailyPrompt,
      );
    });

    test('should classify leave approved and rejected', () {
      expect(
        AvailabilityNotificationRouter.classify({'type': 'LEAVE_APPROVED'}),
        AvailabilityNotificationKind.leaveApproved,
      );
      expect(
        AvailabilityNotificationRouter.classify({'type': 'LEAVE_REJECTED'}),
        AvailabilityNotificationKind.leaveRejected,
      );
    });

    test('should return unknown for missing or other types', () {
      expect(
        AvailabilityNotificationRouter.classify({}),
        AvailabilityNotificationKind.unknown,
      );
      expect(
        AvailabilityNotificationRouter.classify({'type': 'OTHER'}),
        AvailabilityNotificationKind.unknown,
      );
    });
  });
}
