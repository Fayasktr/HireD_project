/// Saved unavailability for one driver. Dates are calendar days, not ranges.
class DriverAvailability {
  const DriverAvailability({
    required this.driverId,
    required this.unavailableDates,
  });

  final String driverId;

  /// Individual unavailable days (date-only values).
  final List<DateTime> unavailableDates;
}

/// Calendar payload: saved unavailability plus trip-assigned days to display.
class AvailabilityCalendarSnapshot {
  const AvailabilityCalendarSnapshot({
    required this.availability,
    required this.tripAssignedDates,
  });

  final DriverAvailability availability;

  /// Days that already have an assigned trip. Consumed as dates only.
  final List<DateTime> tripAssignedDates;
}
