import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_filter.dart';

/// Pure presentation logic for the Trips tab: which trips a [TripFilter]
/// shows and how they group into list sections.
///
/// Kept out of the widget so it can be unit-tested without a widget tree.
class TripListSections {
  const TripListSections({
    required this.ongoing,
    required this.today,
    required this.upcoming,
  });

  final List<Trip> ongoing;
  final List<Trip> today;
  final List<Trip> upcoming;

  static const TripListSections empty = TripListSections(
    ongoing: [],
    today: [],
    upcoming: [],
  );

  bool get isEmpty => ongoing.isEmpty && today.isEmpty && upcoming.isEmpty;

  int get total => ongoing.length + today.length + upcoming.length;

  /// Trips that are still actionable (closed trips live in History).
  static List<Trip> open(List<Trip> trips) => trips
      .where((t) => t.status != TripStatus.closed)
      .toList(growable: false);

  /// Trips visible under [filter].
  static List<Trip> visible(List<Trip> trips, TripFilter filter) {
    final open = TripListSections.open(trips);
    switch (filter) {
      case TripFilter.all:
        return open;
      case TripFilter.today:
        return open.where((t) => t.isToday).toList(growable: false);
      case TripFilter.upcoming:
        return open
            .where((t) => !t.isToday && t.status == TripStatus.assigned)
            .toList(growable: false);
      case TripFilter.ongoing:
        return open.where((t) => t.isOngoing).toList(growable: false);
      case TripFilter.completed:
        return const [];
    }
  }

  /// Groups the trips visible under [filter] into list sections.
  factory TripListSections.from(List<Trip> trips, TripFilter filter) {
    final shown = visible(trips, filter);
    return TripListSections(
      ongoing: shown.where((t) => t.isOngoing).toList(growable: false),
      today: shown
          .where((t) => t.isToday && !t.isOngoing)
          .toList(growable: false),
      upcoming: shown
          .where((t) => !t.isToday && !t.isOngoing)
          .toList(growable: false),
    );
  }

  /// Number of trips behind each filter chip (completed trips live in History,
  /// so that chip never shows a count).
  static Map<TripFilter, int> counts(List<Trip> trips) => {
        for (final filter in TripFilter.values)
          filter: visible(trips, filter).length,
      };
}
