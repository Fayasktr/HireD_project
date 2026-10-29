import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';

/// A row in the period picker, with its mapping to the domain period.
class HistoryPeriodOption {
  const HistoryPeriodOption({
    required this.id,
    required this.label,
    this.year,
    this.month,
  });

  final String id;
  final String label;
  final int? year;
  final int? month;

  HistoryPeriod toDomain() {
    switch (id) {
      case 'this_month':
        return HistoryPeriod.thisMonth;
      case 'last_month':
        return HistoryPeriod.lastMonth;
      case 'all_time':
        return HistoryPeriod.allTime;
      default:
        return HistoryPeriod.month(year!, month!);
    }
  }

  /// This month, last month, the two months before, then all time.
  static List<HistoryPeriodOption> buildOptions(DateTime now) {
    final thisMonth = DateTime(now.year, now.month);
    final lastMonth = DateTime(now.year, now.month - 1);
    final twoAgo = DateTime(now.year, now.month - 2);
    final threeAgo = DateTime(now.year, now.month - 3);

    String monthYear(DateTime d) =>
        '${HistoryStrings.monthNames[d.month - 1]} ${d.year}';

    return [
      HistoryPeriodOption(
        id: 'this_month',
        label: HistoryStrings.periodThisMonth,
        year: thisMonth.year,
        month: thisMonth.month,
      ),
      HistoryPeriodOption(
        id: 'last_month',
        label: HistoryStrings.periodLastMonth,
        year: lastMonth.year,
        month: lastMonth.month,
      ),
      HistoryPeriodOption(
        id: 'month_${twoAgo.year}_${twoAgo.month}',
        label: monthYear(twoAgo),
        year: twoAgo.year,
        month: twoAgo.month,
      ),
      HistoryPeriodOption(
        id: 'month_${threeAgo.year}_${threeAgo.month}',
        label: monthYear(threeAgo),
        year: threeAgo.year,
        month: threeAgo.month,
      ),
      const HistoryPeriodOption(
        id: 'all_time',
        label: HistoryStrings.periodAllTime,
      ),
    ];
  }
}
