import 'package:driver_app/core/cache/duty_cache_keys.dart';
import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:flutter/foundation.dart';

/// Hive persistence for the driver trips list JSON.
abstract final class TripsListCache {
  static Future<void> saveRawMaps(List<Map<String, dynamic>> maps) async {
    try {
      await DutyCacheStore.instance.writeJson(
        DutyCacheKeys.tripsListJson,
        maps,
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
}
