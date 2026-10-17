import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/presentation/content/history_date_format.dart';

/// Groups History list trips by local `endedAt` calendar day.
class HistoryDateGroup {
  const HistoryDateGroup({
    required this.label,
    required this.trips,
  });

  final String label;
  final List<HistoryTrip> trips;

  static List<HistoryDateGroup> group(
    List<HistoryTrip> trips, {
    DateTime? now,
  }) {
    final ref = (now ?? DateTime.now()).toLocal();
    final today = DateTime(ref.year, ref.month, ref.day);
    final yesterday = today.subtract(const Duration(days: 1));

    final map = <DateTime, List<HistoryTrip>>{};
    for (final trip in trips) {
      final local = trip.endedAt.toLocal();
      final key = DateTime(local.year, local.month, local.day);
      map.putIfAbsent(key, () => <HistoryTrip>[]).add(trip);
    }

    final keys = map.keys.toList()..sort((a, b) => b.compareTo(a));
    return keys.map((day) {
      final dayLabel = HistoryDateFormat.weekdayDayMonth(day, now: ref);
      String label;
      if (day == today) {
        label = 'Today · $dayLabel';
      } else if (day == yesterday) {
        label = 'Yesterday · $dayLabel';
      } else {
        label = dayLabel;
      }
      return HistoryDateGroup(label: label, trips: map[day]!);
    }).toList(growable: false);
  }
}
