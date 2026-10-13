/// Hard-coded Availability values for the Phase 1 walkthrough.
///
/// Opening the screen matches the October 2026 design: 14, 15 and 21 October
/// are already saved as unavailable. Trip dots stay on 3 and 5 October.
class AvailabilityDummyData {
  AvailabilityDummyData._();

  // PHASE1-DUMMY
  static final DateTime visibleMonth = DateTime(2026, 10);

  // PHASE1-DUMMY
  static final DateTime today = DateTime(2026, 10, 3);

  // PHASE1-DUMMY
  static final List<DateTime> tripDates = [
    DateTime(2026, 10, 3),
    DateTime(2026, 10, 5),
  ];

  // PHASE1-DUMMY
  static final List<DateTime> savedDates = [
    DateTime(2026, 10, 14),
    DateTime(2026, 10, 15),
    DateTime(2026, 10, 21),
  ];

  // PHASE1-DUMMY
  static final List<DateTime> selectedDates = [
    DateTime(2026, 10, 14),
    DateTime(2026, 10, 15),
    DateTime(2026, 10, 21),
  ];
}
