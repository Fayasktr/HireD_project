/// Renders credit times in a supplied local offset. No device clock.
class WalletTimeFormatter {
  const WalletTimeFormatter();

  static const _notYet = 'Not yet';

  static const _months = <String>[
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

  /// `Today, 11:26 AM`, or `Not yet` when [creditedAtUtc] is null.
  String formatLastCredited({
    required DateTime? creditedAtUtc,
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    if (creditedAtUtc == null) return _notYet;

    final localCredit = _toLocal(creditedAtUtc, utcOffset);
    final localNow = _toLocal(nowUtc, utcOffset);
    final time = _formatClock(localCredit);

    if (_sameDay(localCredit, localNow)) return 'Today, $time';
    if (_sameDay(localCredit, localNow.subtract(const Duration(days: 1)))) {
      return 'Yesterday, $time';
    }

    return '${_formatDate(localCredit)}, $time';
  }

  /// `Today · 11:26 AM`, `Yesterday · 7:32 PM`, or `01 Oct · 2:15 PM`.
  String formatTransactionWhen({
    required DateTime creditedAtUtc,
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    final localCredit = _toLocal(creditedAtUtc, utcOffset);
    final localNow = _toLocal(nowUtc, utcOffset);
    final time = _formatClock(localCredit);

    if (_sameDay(localCredit, localNow)) return 'Today · $time';
    if (_sameDay(localCredit, localNow.subtract(const Duration(days: 1)))) {
      return 'Yesterday · $time';
    }

    return '${_formatDate(localCredit)} · $time';
  }

  DateTime _toLocal(DateTime utc, Duration utcOffset) =>
      utc.toUtc().add(utcOffset);

  bool _sameDay(DateTime a, DateTime b) =>
      a.year == b.year && a.month == b.month && a.day == b.day;

  String _formatDate(DateTime local) {
    final day = local.day.toString().padLeft(2, '0');
    return '$day ${_months[local.month - 1]}';
  }

  String _formatClock(DateTime local) {
    final hour24 = local.hour;
    final minute = local.minute.toString().padLeft(2, '0');
    final period = hour24 >= 12 ? 'PM' : 'AM';
    final hour12 = hour24 % 12 == 0 ? 12 : hour24 % 12;
    return '$hour12:$minute $period';
  }
}
