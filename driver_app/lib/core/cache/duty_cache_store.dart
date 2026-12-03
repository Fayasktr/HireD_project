import 'dart:convert';

import 'package:driver_app/core/cache/duty_cache_keys.dart';
import 'package:hive_flutter/hive_flutter.dart';

/// Thin Hive-backed key/value store for last-good duty payloads.
class DutyCacheStore {
  DutyCacheStore._(this._box);

  final Box<dynamic> _box;

  static DutyCacheStore? _instance;

  static DutyCacheStore get instance {
    final existing = _instance;
    if (existing == null) {
      throw StateError('DutyCacheStore.init() must run before use');
    }
    return existing;
  }

  static Future<DutyCacheStore> init() async {
    if (_instance != null) return _instance!;
    await Hive.initFlutter();
    final box = await Hive.openBox<dynamic>(DutyCacheKeys.boxName);
    return _instance = DutyCacheStore._(box);
  }

  /// Test / reset hook.
  static Future<void> resetForTest() async {
    await _instance?._box.clear();
    _instance = null;
  }

  Future<void> writeJson(String key, Object value) async {
    await _box.put(key, jsonEncode(value));
  }

  Map<String, dynamic>? readJsonMap(String key) {
    final raw = _box.get(key);
    if (raw is! String || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is Map<String, dynamic>) return decoded;
      if (decoded is Map) return Map<String, dynamic>.from(decoded);
    } catch (_) {
      return null;
    }
    return null;
  }

  List<dynamic>? readJsonList(String key) {
    final raw = _box.get(key);
    if (raw is! String || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is List) return decoded;
    } catch (_) {
      return null;
    }
    return null;
  }

  Future<void> writeString(String key, String value) => _box.put(key, value);

  String? readString(String key) {
    final raw = _box.get(key);
    return raw is String ? raw : null;
  }

  Future<void> writeBool(String key, bool value) => _box.put(key, value);

  bool? readBool(String key) {
    final raw = _box.get(key);
    return raw is bool ? raw : null;
  }

  Future<void> delete(String key) => _box.delete(key);
}
