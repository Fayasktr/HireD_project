/// Period filter applied to `endedAt` (device local calendar).
sealed class HistoryPeriod {
  const HistoryPeriod();

  static const HistoryPeriod thisMonth = ThisMonthPeriod();
  static const HistoryPeriod lastMonth = LastMonthPeriod();
  static const HistoryPeriod allTime = AllTimePeriod();

  static HistoryPeriod month(int year, int month) =>
      MonthPeriod(year: year, month: month);
}

final class ThisMonthPeriod extends HistoryPeriod {
  const ThisMonthPeriod();
}

final class LastMonthPeriod extends HistoryPeriod {
  const LastMonthPeriod();
}

final class AllTimePeriod extends HistoryPeriod {
  const AllTimePeriod();
}

final class MonthPeriod extends HistoryPeriod {
  const MonthPeriod({required this.year, required this.month});

  final int year;
  final int month;
}
