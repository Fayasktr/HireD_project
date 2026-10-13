/// Copy for the Availability screen.
class AvailabilityStrings {
  AvailabilityStrings._();

  static const String title = 'Availability';
  static const String subtitle =
      'Mark the days you cannot take trips. HireD will not assign you trips on those days.';

  static const String previousMonth = 'Previous month';
  static const String nextMonth = 'Next month';

  static const String today = 'Today';
  static const String unavailable = 'Unavailable';
  static const String selected = 'Selected';
  static const String tripAssigned = 'Trip assigned';

  static const String markedEmpty = 'No days selected yet.';

  static const String notSavedYet = 'Not saved yet';
  static const String saved = 'Saved';
  static const String discard = 'Discard';
  static const String saveChanges = 'Save changes';
  static const String changesSaved = 'Availability changes saved';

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

  static String markedUnavailableTitle(int count) => 'Selected ($count)';

  static String daysSelected(int count) {
    if (count == 1) return '1 day selected';
    return '$count days selected';
  }

  static String removeDateLabel(String chipLabel) => 'Remove $chipLabel';
}
