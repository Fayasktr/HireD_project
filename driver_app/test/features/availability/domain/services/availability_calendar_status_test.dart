import 'package:driver_app/features/availability/domain/services/availability_calendar_status.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  group('AvailabilityCalendarStatus.resolve', () {
    test('should prefer unavailable over pending, rejected, and trip', () {
      final kind = AvailabilityCalendarStatus.resolve(
        date: day(2026, 11, 26),
        unavailableDates: {day(2026, 11, 26)},
        pendingLeaveDates: {day(2026, 11, 26)},
        rejectedLeaveDates: {day(2026, 11, 26)},
        tripAssignedDates: {day(2026, 11, 26)},
      );

      expect(kind, AvailabilityDayKind.unavailable);
    });

    test('should prefer pending over rejected and trip', () {
      final kind = AvailabilityCalendarStatus.resolve(
        date: day(2026, 11, 25),
        unavailableDates: {},
        pendingLeaveDates: {day(2026, 11, 25)},
        rejectedLeaveDates: {day(2026, 11, 25)},
        tripAssignedDates: {day(2026, 11, 25)},
      );

      expect(kind, AvailabilityDayKind.leavePending);
    });

    test('should prefer rejected over trip', () {
      final kind = AvailabilityCalendarStatus.resolve(
        date: day(2026, 11, 27),
        unavailableDates: {},
        pendingLeaveDates: {},
        rejectedLeaveDates: {day(2026, 11, 27)},
        tripAssignedDates: {day(2026, 11, 27)},
      );

      expect(kind, AvailabilityDayKind.leaveRejected);
    });

    test('should return tripAssigned when only trip list matches', () {
      final kind = AvailabilityCalendarStatus.resolve(
        date: day(2026, 11, 24),
        unavailableDates: {},
        pendingLeaveDates: {},
        rejectedLeaveDates: {},
        tripAssignedDates: {day(2026, 11, 24)},
      );

      expect(kind, AvailabilityDayKind.tripAssigned);
    });

    test('should return plain when date is unmarked', () {
      final kind = AvailabilityCalendarStatus.resolve(
        date: day(2026, 11, 28),
        unavailableDates: {day(2026, 11, 26)},
        pendingLeaveDates: {},
        rejectedLeaveDates: {},
        tripAssignedDates: {},
      );

      expect(kind, AvailabilityDayKind.plain);
    });
  });

  group('AvailabilityCalendarStatus.dateOnly', () {
    test('should strip time component', () {
      expect(
        AvailabilityCalendarStatus.dateOnly(DateTime(2026, 11, 24, 18, 30)),
        day(2026, 11, 24),
      );
    });
  });
}
