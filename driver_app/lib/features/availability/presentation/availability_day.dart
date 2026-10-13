/// One in-month day, already marked for the calendar to paint.
class AvailabilityDay {
  const AvailabilityDay({
    required this.date,
    required this.isToday,
    required this.isUnavailable,
    required this.isTripAssigned,
  });

  final DateTime date;
  final bool isToday;
  final bool isUnavailable;
  final bool isTripAssigned;
}
