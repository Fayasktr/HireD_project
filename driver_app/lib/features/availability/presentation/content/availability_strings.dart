/// Copy for the Availability screen and daily prompt.
class AvailabilityStrings {
  AvailabilityStrings._();

  static const String title = 'Availability';
  static const String subtitle =
      'View leave and trip days. Use the daily prompt to confirm tomorrow — '
      'the calendar is read-only.';

  static const String previousMonth = 'Previous month';
  static const String nextMonth = 'Next month';

  static const String today = 'Today';
  static const String unavailable = 'Unavailable';
  static const String leavePending = 'Leave pending';
  static const String leaveRejected = 'Leave rejected';
  static const String tripAssigned = 'Trip assigned';
  static const String available = 'Available';

  static String tomorrowCtaTitle(bool isToday) => 'Available ${isToday? 'Today' : 'Tomorrow'}?';
  static String tomorrowCtaSubtitle(bool isToday) =>
      'Tell HireD if you can take trips ${isToday? 'today': 'tomorrow'}.';
  static String tomorrowStatusYes(bool isToday) => 'Marked available for ${isToday? 'today': 'tomorrow'}';
  static String tomorrowStatusPending(bool isToday) => 'Leave pending for ${isToday? 'today': 'tomorrow'}';
  static String tomorrowStatusUnavailable(bool isToday) => 'Unavailable ${isToday? 'today': 'tomorrow'}';

  static String promptTitle(bool isToday) => 'Available ${isToday? 'today': 'tomorrow'}?';
  static String promptBody(bool isToday) =>
      'Confirm if you can take trips ${isToday? 'today': 'on the next working day.'}';
  static const String promptYes = 'Yes';
  static const String promptNo = 'No';
  static const String closePrompt = 'Close';
  static const String leaveReasonLabel = 'Reason (optional)';
  static const String leaveReasonHint = 'Why do you need leave?';
  static const String submitLeave = 'Submit leave';
  static const String cancel = 'Cancel';
  static const String availabilityTabBadge = 'Availability action required';
  static const String leaveSubmitted = 'Leave request submitted';
  static const String availabilityConfirmed = 'Availability confirmed';
  static const String leaveApproved = 'Your leave was approved';
  static const String leaveRejectedSnack = 'Your leave was rejected';

  static const String loading = 'Loading availability';
  static const String loadError = 'Could not load availability.';
  static const String retry = 'Try again';

  static const List<String> weekdayLetters = [
    'M',
    'T',
    'W',
    'T',
    'F',
    'S',
    'S',
  ];

  static const List<String> _months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  static const List<String> _monthsShort = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  static const List<String> _weekdaysShort = [
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
    'Sun',
  ];

  static String monthYear(DateTime date) =>
      '${_months[date.month - 1]} ${date.year}';

  static String chipLabel(DateTime date) =>
      '${_weekdaysShort[date.weekday - 1]}, ${date.day} ${_monthsShort[date.month - 1]}';

  static String promptForDate(DateTime date) =>
      'For ${chipLabel(date)}';
}
