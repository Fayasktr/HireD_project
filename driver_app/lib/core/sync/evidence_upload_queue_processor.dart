import 'dart:io';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:driver_app/core/sync/evidence_upload_queue.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:flutter/foundation.dart';

/// Retries queued evidence uploads when connectivity returns.
class EvidenceUploadQueueProcessor {
  EvidenceUploadQueueProcessor({
    required this.remote,
    Connectivity? connectivity,
  }) : _connectivity = connectivity ?? Connectivity();

  final TripRemoteDataSource remote;
  final Connectivity _connectivity;
  bool _flushing = false;

  Future<void> flush() async {
    if (_flushing) return;
    _flushing = true;
    try {
      final status = await _connectivity.checkConnectivity();
      if (status.contains(ConnectivityResult.none)) return;

      final queue = EvidenceUploadQueue.instance;
      for (final item in queue.peekAll()) {
        final file = File(item.localPath);
        if (!await file.exists()) {
          await queue.remove(item.id);
          continue;
        }

        try {
          final type = _parseType(item.evidenceType);
          if (type == null) {
            await queue.remove(item.id);
            continue;
          }
          await remote.uploadLocalEvidenceFile(
            tripId: item.tripId,
            evidenceType: type,
            localPath: item.localPath,
          );
          await queue.remove(item.id);
        } catch (e, st) {
          debugPrint('Evidence queue item failed: $e\n$st');
          await queue.update(
            item.copyWith(
              attempts: item.attempts + 1,
              lastError: e.toString(),
            ),
          );
        }
      }
    } finally {
      _flushing = false;
    }
  }

  TripEvidenceType? _parseType(String raw) {
    for (final value in TripEvidenceType.values) {
      if (value.name == raw) return value;
    }
    return TripEvidenceType.fromApi(raw);
  }
}
