/// Pure selection rules for marking days unavailable (Rules 1–4).
class AvailabilitySelectionPolicy {
  const AvailabilitySelectionPolicy();

  /// Whether [date] may be added to the unavailable draft.
  ///
  /// Today and earlier are rejected. Trip-assigned days are rejected.
  bool canMarkUnavailable({
    required DateTime date,
    required DateTime today,
    required Set<DateTime> tripAssignedDates,
  }) {
    final day = dateOnly(date);
    final todayOnly = dateOnly(today);
    if (!day.isAfter(todayOnly)) return false;

    final trips = tripAssignedDates.map(dateOnly).toSet();
    if (trips.contains(day)) return false;

    return true;
  }

  /// Toggles [date] in [currentSelection]. Rejected taps leave the set unchanged.
  Set<DateTime> toggleDate({
    required DateTime date,
    required DateTime today,
    required Set<DateTime> tripAssignedDates,
    required Set<DateTime> currentSelection,
  }) {
    final day = dateOnly(date);
    final selection = currentSelection.map(dateOnly).toSet();

    if (selection.contains(day)) {
      selection.remove(day);
      return selection;
    }

    if (!canMarkUnavailable(
      date: day,
      today: today,
      tripAssignedDates: tripAssignedDates,
    )) {
      return selection;
    }

    selection.add(day);
    return selection;
  }

  /// Normalizes to a sorted list of unique date-only values (no ranges).
  List<DateTime> normalizeUnavailableDates(Iterable<DateTime> dates) {
    final unique = dates.map(dateOnly).toSet().toList()..sort();
    return unique;
  }

  /// Calendar day with time stripped for stable equality.
  static DateTime dateOnly(DateTime value) =>
      DateTime(value.year, value.month, value.day);
}
