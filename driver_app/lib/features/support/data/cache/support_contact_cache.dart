import 'package:driver_app/core/cache/duty_cache_keys.dart';
import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:driver_app/features/support/domain/entities/support_contact.dart';
import 'package:flutter/foundation.dart';

/// Hive cache for Help & Support contact details.
abstract final class SupportContactCache {
  static Future<void> save(SupportContact contact) async {
    try {
      await DutyCacheStore.instance.writeJson(
        DutyCacheKeys.supportContactJson,
        {
          'phone': contact.phone,
          'whatsapp': contact.whatsapp,
          'email': contact.email,
          'supportHours': contact.supportHours,
        },
      );
    } catch (e, st) {
      debugPrint('SupportContactCache.save failed: $e\n$st');
    }
  }

  static SupportContact? read() {
    try {
      final map = DutyCacheStore.instance.readJsonMap(
        DutyCacheKeys.supportContactJson,
      );
      if (map == null) return null;
      return SupportContact.fromJson(map);
    } catch (_) {
      return null;
    }
  }
}
