/// One in-month day, already marked for the calendar to paint.
class AvailabilityDay {
  const AvailabilityDay({
    required this.date,
    required this.isToday,
    required this.isPast,
    required this.isUnavailable,
    required this.isLeavePending,
    required this.isLeaveRejected,
    required this.isTripAssigned,
  });

  final DateTime date;
  final bool isToday;
  final bool isPast;
  final bool isUnavailable;
  final bool isLeavePending;
  final bool isLeaveRejected;
  final bool isTripAssigned;
}
