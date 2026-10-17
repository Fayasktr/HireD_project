/// Lightweight local date/time formatting (no `intl` dependency).
class HistoryDateFormat {
  HistoryDateFormat._();

  static const _monthsShort = <String>[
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

  static const _weekdaysShort = <String>[
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
    'Sun',
  ];

  static String weekdayShort(DateTime d) => _weekdaysShort[d.weekday - 1];

  static String monthShort(DateTime d) => _monthsShort[d.month - 1];

  /// `Fri, 2 Oct 2026`
  static String weekdayDayMonthYear(DateTime d) {
    final local = d.toLocal();
    return '${weekdayShort(local)}, ${local.day} ${monthShort(local)} ${local.year}';
  }

  /// `Fri, 2 Oct` (year only when not current year)
  static String weekdayDayMonth(DateTime d, {DateTime? now}) {
    final local = d.toLocal();
    final ref = (now ?? DateTime.now()).toLocal();
    final base = '${weekdayShort(local)}, ${local.day} ${monthShort(local)}';
    if (local.year != ref.year) return '$base ${local.year}';
    return base;
  }

  /// `6:45 PM`
  static String time12h(DateTime d) {
    final local = d.toLocal();
    final hour24 = local.hour;
    final period = hour24 >= 12 ? 'PM' : 'AM';
    final hour12 = hour24 % 12 == 0 ? 12 : hour24 % 12;
    final minute = local.minute.toString().padLeft(2, '0');
    return '$hour12:$minute $period';
  }

  /// `Fri, 2 Oct 2026 · 6:45 PM · Nair Logistics`
  static String scheduleWithCompany(DateTime scheduledAt, String company) {
    return '${weekdayDayMonthYear(scheduledAt)} · ${time12h(scheduledAt)} · $company';
  }

  /// `2 Oct, 7:32 PM`
  static String dayMonthTime(DateTime d) {
    final local = d.toLocal();
    return '${local.day} ${monthShort(local)}, ${time12h(local)}';
  }

  /// `Updated 24 Sep, 7:30 PM`
  static String updatedCaption(DateTime d) => 'Updated ${dayMonthTime(d)}';

  /// `Sun, 27 Sep, 9:00 AM`
  static String weekdayDayMonthTime(DateTime d) {
    final local = d.toLocal();
    return '${weekdayShort(local)}, ${local.day} ${monthShort(local)}, ${time12h(local)}';
  }

  /// Indian-style grouping: `₹2,850`
  static String formatRupees(int amount) {
    return '₹${_indianGroup(amount.abs())}';
  }

  static String _indianGroup(int n) {
    final s = n.toString();
    if (s.length <= 3) return s;
    final last3 = s.substring(s.length - 3);
    var rest = s.substring(0, s.length - 3);
    final parts = <String>[];
    while (rest.length > 2) {
      parts.insert(0, rest.substring(rest.length - 2));
      rest = rest.substring(0, rest.length - 2);
    }
    if (rest.isNotEmpty) parts.insert(0, rest);
    return '${parts.join(',')},$last3';
  }
}
