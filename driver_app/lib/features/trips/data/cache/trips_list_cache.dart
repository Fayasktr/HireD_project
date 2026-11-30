import 'package:driver_app/core/cache/duty_cache_keys.dart';
import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:flutter/foundation.dart';

/// Hive persistence for **today's duty trips** (assigned / ongoing) + details.
abstract final class TripsListCache {
  /// Persists only trips needed for today's duty (not history / past closed).
  static Future<void> saveRawMaps(List<Map<String, dynamic>> maps) async {
    try {
      final duty = maps.where(isDutyTripForToday).toList(growable: false);
      await DutyCacheStore.instance.writeJson(
        DutyCacheKeys.tripsListJson,
        duty,
      );
    } catch (e, st) {
      debugPrint('TripsListCache.save failed: $e\n$st');
    }
  }

  static List<Trip> readTrips() {
    try {
      final raw = DutyCacheStore.instance.readJsonList(
        DutyCacheKeys.tripsListJson,
      );
      if (raw == null) return const [];
      return raw
          .whereType<Map>()
          .map((e) => TripModel.fromJson(Map<String, dynamic>.from(e)))
          .map((m) => m.toEntity())
          .toList(growable: false);
    } catch (_) {
      return const [];
    }
  }

  /// Today's assigned trips + any still-ongoing legs (full payload for details).
  @visibleForTesting
  static bool isDutyTripForToday(Map<String, dynamic> map) {
    if (map['isToday'] == true) return true;

    final status = (map['status'] as String? ?? '').toUpperCase();
    if (status == 'ONGOING' || status == 'IN_PROGRESS') return true;

    // Assigned with a schedule that falls on the device's local calendar day.
    if (status == 'ASSIGNED') {
      final scheduled = DateTime.tryParse(map['scheduledAt'] as String? ?? '');
      if (scheduled == null) return false;
      final local = scheduled.toLocal();
      final now = DateTime.now();
      return local.year == now.year &&
          local.month == now.month &&
          local.day == now.day;
    }
    return false;
  }
}
