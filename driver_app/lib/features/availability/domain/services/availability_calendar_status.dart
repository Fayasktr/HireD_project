/// Visual kind for one calendar day (read-only).
enum AvailabilityDayKind {
  unavailable,
  leavePending,
  leaveRejected,
  tripAssigned,
  plain,
}

/// Resolves display precedence for overlapping date lists.
class AvailabilityCalendarStatus {
  const AvailabilityCalendarStatus._();

  /// Precedence: unavailable > pending > rejected > trip > plain.
  static AvailabilityDayKind resolve({
    required DateTime date,
    required Set<DateTime> unavailableDates,
    required Set<DateTime> pendingLeaveDates,
    required Set<DateTime> rejectedLeaveDates,
    required Set<DateTime> tripAssignedDates,
  }) {
    final day = dateOnly(date);
    if (unavailableDates.map(dateOnly).contains(day)) {
      return AvailabilityDayKind.unavailable;
    }
    if (pendingLeaveDates.map(dateOnly).contains(day)) {
      return AvailabilityDayKind.leavePending;
    }
    if (rejectedLeaveDates.map(dateOnly).contains(day)) {
      return AvailabilityDayKind.leaveRejected;
    }
    if (tripAssignedDates.map(dateOnly).contains(day)) {
      return AvailabilityDayKind.tripAssigned;
    }
    return AvailabilityDayKind.plain;
  }

  static DateTime dateOnly(DateTime value) =>
      DateTime(value.year, value.month, value.day);
}
