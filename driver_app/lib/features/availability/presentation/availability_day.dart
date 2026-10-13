/// One in-month day, already marked for the calendar to paint.
class AvailabilityDay {
  const AvailabilityDay({
    required this.date,
    required this.isToday,
    required this.isPastOrToday,
    required this.isSavedUnavailable,
    required this.isPendingUnavailable,
    required this.isTripAssigned,
  });

  final DateTime date;
  final bool isToday;

  /// Today and earlier cannot be marked unavailable.
  final bool isPastOrToday;

  /// Already saved as unavailable in the last save.
  final bool isSavedUnavailable;

  /// Newly selected and not saved yet.
  final bool isPendingUnavailable;

  final bool isTripAssigned;

  bool get isUnavailable => isSavedUnavailable || isPendingUnavailable;
}
