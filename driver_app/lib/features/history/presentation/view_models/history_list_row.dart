import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/presentation/view_models/history_date_group.dart';

/// One card in the History list, with a date header on the first trip of
/// each day.
class HistoryListRow {
  const HistoryListRow({required this.trip, this.dateHeader});

  final String? dateHeader;
  final HistoryTrip trip;

  /// Flattens trips into rows grouped by day (newest day first).
  static List<HistoryListRow> fromTrips(
    List<HistoryTrip> trips, {
    DateTime? now,
  }) {
    final rows = <HistoryListRow>[];
    for (final group in HistoryDateGroup.group(trips, now: now)) {
      for (var i = 0; i < group.trips.length; i++) {
        rows.add(
          HistoryListRow(
            dateHeader: i == 0 ? group.label : null,
            trip: group.trips[i],
          ),
        );
      }
    }
    return rows;
  }
}
