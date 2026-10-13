import 'package:driver_app/features/availability/domain/services/availability_selection_policy.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  late AvailabilitySelectionPolicy policy;

  setUp(() {
    policy = const AvailabilitySelectionPolicy();
  });

  group('canMarkUnavailable', () {
    test('should reject the date when it is before today', () {
      expect(
        policy.canMarkUnavailable(
          date: day(2026, 10, 2),
          today: kToday,
          tripAssignedDates: {},
        ),
        isFalse,
      );
    });

    test('should reject the date when it is today', () {
      expect(
        policy.canMarkUnavailable(
          date: kToday,
          today: kToday,
          tripAssignedDates: {},
        ),
        isFalse,
      );
    });

    test('should allow the date when it is tomorrow', () {
      expect(
        policy.canMarkUnavailable(
          date: day(2026, 10, 4),
          today: kToday,
          tripAssignedDates: {},
        ),
        isTrue,
      );
    });

    test('should reject the date when a trip is already assigned', () {
      expect(
        policy.canMarkUnavailable(
          date: day(2026, 10, 5),
          today: kToday,
          tripAssignedDates: {day(2026, 10, 5)},
        ),
        isFalse,
      );
    });

    test('should allow a future date with no trip assigned', () {
      expect(
        policy.canMarkUnavailable(
          date: day(2026, 10, 18),
          today: kToday,
          tripAssignedDates: {day(2026, 10, 5)},
        ),
        isTrue,
      );
    });

    test('should ignore time-of-day when comparing calendar dates', () {
      expect(
        policy.canMarkUnavailable(
          date: DateTime(2026, 10, 4, 23, 59),
          today: DateTime(2026, 10, 3, 0, 1),
          tripAssignedDates: {},
        ),
        isTrue,
      );
    });
  });

  group('toggleDate', () {
    test('should add a valid future date when it is not selected', () {
      final next = policy.toggleDate(
        date: day(2026, 10, 14),
        today: kToday,
        tripAssignedDates: {},
        currentSelection: {},
      );

      expect(next, {day(2026, 10, 14)});
    });

    test('should remove the date when it is already selected', () {
      final next = policy.toggleDate(
        date: day(2026, 10, 14),
        today: kToday,
        tripAssignedDates: {},
        currentSelection: {day(2026, 10, 14), day(2026, 10, 21)},
      );

      expect(next, {day(2026, 10, 21)});
    });

    test('should leave selection unchanged when the date is in the past', () {
      final current = {day(2026, 10, 14)};
      final next = policy.toggleDate(
        date: day(2026, 10, 1),
        today: kToday,
        tripAssignedDates: {},
        currentSelection: current,
      );

      expect(next, current);
    });

    test('should leave selection unchanged when a trip is assigned', () {
      final current = {day(2026, 10, 14)};
      final next = policy.toggleDate(
        date: day(2026, 10, 5),
        today: kToday,
        tripAssignedDates: {day(2026, 10, 5)},
        currentSelection: current,
      );

      expect(next, current);
    });

    test('should allow multiple unrelated dates in the selection', () {
      var selection = <DateTime>{};
      selection = policy.toggleDate(
        date: day(2026, 10, 14),
        today: kToday,
        tripAssignedDates: {},
        currentSelection: selection,
      );
      selection = policy.toggleDate(
        date: day(2026, 10, 18),
        today: kToday,
        tripAssignedDates: {},
        currentSelection: selection,
      );
      selection = policy.toggleDate(
        date: day(2026, 10, 27),
        today: kToday,
        tripAssignedDates: {},
        currentSelection: selection,
      );

      expect(
        selection,
        {day(2026, 10, 14), day(2026, 10, 18), day(2026, 10, 27)},
      );
    });
  });

  group('normalizeUnavailableDates', () {
    test('should store consecutive days as individual dates not a range', () {
      final normalized = policy.normalizeUnavailableDates([
        day(2026, 10, 14),
        day(2026, 10, 15),
        day(2026, 10, 16),
      ]);

      expect(normalized, [
        day(2026, 10, 14),
        day(2026, 10, 15),
        day(2026, 10, 16),
      ]);
    });

    test('should drop duplicate dates and sort ascending', () {
      final normalized = policy.normalizeUnavailableDates([
        day(2026, 10, 21),
        day(2026, 10, 14),
        DateTime(2026, 10, 14, 18),
        day(2026, 10, 21),
      ]);

      expect(normalized, [day(2026, 10, 14), day(2026, 10, 21)]);
    });

    test('should return an empty list when given no dates', () {
      expect(policy.normalizeUnavailableDates(const []), isEmpty);
    });
  });
}
