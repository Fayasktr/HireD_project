import 'dart:math' as math;

import 'package:driver_app/features/trips/domain/entities/trip_location.dart';

/// Start→end device GPS haversine for close-trip `gpsDistanceKm`.
class TripGpsDistance {
  TripGpsDistance._();

  static const double _earthRadiusKm = 6371;

  /// Straight-line km between [start] and [end], rounded to 2 decimals.
  /// Returns null when either point is missing.
  static double? startToEndKm({
    required TripLocation? start,
    required TripLocation? end,
  }) {
    if (start == null || end == null) return null;
    if (!_isFiniteCoord(start) || !_isFiniteCoord(end)) return null;

    final km = _haversineKm(start, end);
    return double.parse(km.toStringAsFixed(2));
  }

  static bool _isFiniteCoord(TripLocation point) {
    return point.latitude.isFinite && point.longitude.isFinite;
  }

  static double _haversineKm(TripLocation a, TripLocation b) {
    if (a.latitude == b.latitude && a.longitude == b.longitude) {
      return 0;
    }

    final dLat = _toRad(b.latitude - a.latitude);
    final dLon = _toRad(b.longitude - a.longitude);
    final lat1 = _toRad(a.latitude);
    final lat2 = _toRad(b.latitude);

    final h = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(lat1) * math.cos(lat2) * math.sin(dLon / 2) * math.sin(dLon / 2);
    final c = 2 * math.atan2(math.sqrt(h), math.sqrt(1 - h));
    return _earthRadiusKm * c;
  }

  static double _toRad(double deg) => deg * math.pi / 180;
}
