import 'dart:convert';

import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:flutter/foundation.dart';
import 'package:hive_flutter/hive_flutter.dart';

/// One pending evidence / trip multipart job for offline retry.
class EvidenceQueueItem {
  EvidenceQueueItem({
    required this.id,
    required this.tripId,
    required this.kind,
    required this.localPath,
    required this.evidenceType,
    required this.createdAtUtc,
    this.attempts = 0,
    this.lastError,
  });

  final String id;
  final String tripId;

  /// e.g. `upload_file`, `start_odometer`, `close_odometer`.
  final String kind;
  final String localPath;
  final String evidenceType;
  final DateTime createdAtUtc;
  final int attempts;
  final String? lastError;

  Map<String, dynamic> toJson() => {
        'id': id,
        'tripId': tripId,
        'kind': kind,
        'localPath': localPath,
        'evidenceType': evidenceType,
        'createdAtUtc': createdAtUtc.toIso8601String(),
        'attempts': attempts,
        'lastError': lastError,
      };

  factory EvidenceQueueItem.fromJson(Map<String, dynamic> json) {
    return EvidenceQueueItem(
      id: json['id'] as String? ?? '',
      tripId: json['tripId'] as String? ?? '',
      kind: json['kind'] as String? ?? 'upload_file',
      localPath: json['localPath'] as String? ?? '',
      evidenceType: json['evidenceType'] as String? ?? '',
      createdAtUtc: DateTime.tryParse(json['createdAtUtc'] as String? ?? '')
              ?.toUtc() ??
          DateTime.now().toUtc(),
      attempts: json['attempts'] as int? ?? 0,
      lastError: json['lastError'] as String?,
    );
  }

  EvidenceQueueItem copyWith({
    int? attempts,
    String? lastError,
  }) {
    return EvidenceQueueItem(
      id: id,
      tripId: tripId,
      kind: kind,
      localPath: localPath,
      evidenceType: evidenceType,
      createdAtUtc: createdAtUtc,
      attempts: attempts ?? this.attempts,
      lastError: lastError ?? this.lastError,
    );
  }
}

/// Durable Hive queue for evidence uploads that failed offline / timed out.
class EvidenceUploadQueue {
  EvidenceUploadQueue._(this._box);

  static const _boxName = 'hired_evidence_queue_v1';
  static EvidenceUploadQueue? _instance;

  final Box<String> _box;

  static EvidenceUploadQueue get instance {
    final existing = _instance;
    if (existing == null) {
      throw StateError('EvidenceUploadQueue.init() must run before use');
    }
    return existing;
  }

  static Future<EvidenceUploadQueue> init() async {
    if (_instance != null) return _instance!;
    // DutyCacheStore already called Hive.initFlutter().
    try {
      DutyCacheStore.instance;
    } catch (_) {
      await Hive.initFlutter();
    }
    final box = await Hive.openBox<String>(_boxName);
    return _instance = EvidenceUploadQueue._(box);
  }

  Future<void> enqueue(EvidenceQueueItem item) async {
    await _box.put(item.id, jsonEncode(item.toJson()));
  }

  Future<EvidenceQueueItem> enqueueUpload({
    required String tripId,
    required String localPath,
    required String evidenceType,
    String kind = 'upload_file',
  }) async {
    final item = EvidenceQueueItem(
      id: 'evq_${DateTime.now().microsecondsSinceEpoch}_'
          '${localPath.hashCode.abs()}',
      tripId: tripId,
      kind: kind,
      localPath: localPath,
      evidenceType: evidenceType,
      createdAtUtc: DateTime.now().toUtc(),
    );
    await enqueue(item);
    return item;
  }

  List<EvidenceQueueItem> peekAll() {
    return _box.values
        .map((raw) {
          try {
            final map = jsonDecode(raw);
            if (map is Map<String, dynamic>) {
              return EvidenceQueueItem.fromJson(map);
            }
            if (map is Map) {
              return EvidenceQueueItem.fromJson(Map<String, dynamic>.from(map));
            }
          } catch (e, st) {
            debugPrint('EvidenceUploadQueue parse failed: $e\n$st');
          }
          return null;
        })
        .whereType<EvidenceQueueItem>()
        .toList(growable: false);
  }

  Future<void> remove(String id) => _box.delete(id);

  Future<void> update(EvidenceQueueItem item) =>
      _box.put(item.id, jsonEncode(item.toJson()));

  int get length => _box.length;
}
