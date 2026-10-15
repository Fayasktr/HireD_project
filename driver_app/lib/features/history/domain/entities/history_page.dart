import 'package:driver_app/features/history/domain/entities/history_trip.dart';

/// Cursor-paginated page of History trips.
class HistoryPage {
  const HistoryPage({
    required this.items,
    this.nextCursor,
  });

  final List<HistoryTrip> items;

  /// Null means no more pages.
  final String? nextCursor;
}
