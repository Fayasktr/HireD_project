/// Tomorrow check-in status from GET `/driver/availability`.
enum TomorrowAvailabilityStatus {
  notMarked,
  yes,
  leavePending,
  unavailable;

  static TomorrowAvailabilityStatus fromApi(String raw) {
    switch (raw) {
      case 'NOT_MARKED':
        return TomorrowAvailabilityStatus.notMarked;
      case 'YES':
        return TomorrowAvailabilityStatus.yes;
      case 'LEAVE_PENDING':
        return TomorrowAvailabilityStatus.leavePending;
      case 'UNAVAILABLE':
        return TomorrowAvailabilityStatus.unavailable;
      default:
        throw FormatException('Invalid tomorrow status: $raw');
    }
  }

  String get apiValue {
    switch (this) {
      case TomorrowAvailabilityStatus.notMarked:
        return 'NOT_MARKED';
      case TomorrowAvailabilityStatus.yes:
        return 'YES';
      case TomorrowAvailabilityStatus.leavePending:
        return 'LEAVE_PENDING';
      case TomorrowAvailabilityStatus.unavailable:
        return 'UNAVAILABLE';
    }
  }
}

/// Tomorrow prompt target date + status.
class TomorrowAvailability {
  const TomorrowAvailability({
    required this.forDate,
    required this.status,
  });

  final DateTime forDate;
  final TomorrowAvailabilityStatus status;
}
