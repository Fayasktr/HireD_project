import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';

/// Display labels for a trip's real start / close timestamps.
///
/// Returns `null` when the timestamp is unknown so callers can show a neutral
/// placeholder instead of an invented time.
class TripTimeLabels {
  TripTimeLabels._();

  static const _formatter = TripTimeFormatter();

  static String? started(Trip trip) => _format(trip.startedAt);

  static String? closed(Trip trip) => _format(trip.completedAt);

  static String? _format(DateTime? value) {
    if (value == null) return null;
    return _formatter.formatForDisplay(
      value,
      deviceTimeZoneOffset: DateTime.now().timeZoneOffset,
    );
  }
}
