import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';

/// Calendar date sets for one driver. Dates are calendar days, not ranges.
class DriverAvailability {
  const DriverAvailability({
    required this.driverId,
    this.driverCode,
    required this.unavailableDates,
    this.pendingLeaveDates = const [],
    this.rejectedLeaveDates = const [],
  });

  final String driverId;
  final String? driverCode;

  /// Approved leave (`NO` + `APPROVED`).
  final List<DateTime> unavailableDates;

  /// Leave awaiting review (`NO` + `PENDING`).
  final List<DateTime> pendingLeaveDates;

  /// Rejected leave (`NO` + `REJECTED`).
  final List<DateTime> rejectedLeaveDates;
}

/// Calendar payload: leave sets, trip days, and tomorrow prompt state.
class AvailabilityCalendarSnapshot {
  const AvailabilityCalendarSnapshot({
    required this.availability,
    required this.tripAssignedDates,
    this.tomorrow,
  });

  final DriverAvailability availability;
  final List<DateTime> tripAssignedDates;
  final TomorrowAvailability? tomorrow;
}
