import 'package:driver_app/core/cache/duty_cache_keys.dart';
import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:flutter/foundation.dart';

/// Last-good availability calendar for offline open.
abstract final class AvailabilityDutyCache {
  static Future<void> saveDto(AvailabilityDto dto) async {
    try {
      await DutyCacheStore.instance.writeJson(
        DutyCacheKeys.availabilityJson,
        dto.toMap(),
      );
    } catch (e, st) {
      debugPrint('AvailabilityDutyCache.save failed: $e\n$st');
    }
  }

  static AvailabilityCalendarSnapshot? readSnapshot() {
    try {
      final map = DutyCacheStore.instance.readJsonMap(
        DutyCacheKeys.availabilityJson,
      );
      if (map == null) return null;
      return AvailabilityDto.fromMap(map).toSnapshot();
    } catch (_) {
      return null;
    }
  }
}
