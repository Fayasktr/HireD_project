import 'package:driver_app/core/cache/duty_cache_keys.dart';
import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_ledger_direction.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:flutter/foundation.dart';

/// Persists the last successful default wallet snapshot for offline open.
abstract final class WalletDutyCache {
  static Future<void> save(WalletSnapshot snapshot) async {
    try {
      await DutyCacheStore.instance.writeJson(
        DutyCacheKeys.walletSnapshotJson,
        {
          'summary': {
            'totalEarnedRupees': snapshot.summary.totalEarnedRupees,
            'monthEarningsRupees': snapshot.summary.monthEarningsRupees,
            'lastCreditedAtUtc':
                snapshot.summary.lastCreditedAtUtc?.toIso8601String(),
            'driverType': snapshot.summary.driverType?.name,
            'monthSalaryRupees': snapshot.summary.monthSalaryRupees,
            'monthSalaryPercentEarningsRupees':
                snapshot.summary.monthSalaryPercentEarningsRupees,
            'monthTotalCompensationRupees':
                snapshot.summary.monthTotalCompensationRupees,
            'lifetimeTripEarningsRupees':
                snapshot.summary.lifetimeTripEarningsRupees,
          },
          'transactions': snapshot.transactions
              .map(
                (t) => {
                  'id': t.id,
                  'tripCode': t.tripCode,
                  'routeLabel': t.routeLabel,
                  'title': t.title,
                  'creditedAtUtc': t.creditedAtUtc.toIso8601String(),
                  'amountRupees': t.amountRupees,
                  'balanceAfterRupees': t.balanceAfterRupees,
                  'entryType': t.entryType.name,
                  'direction': t.direction.name,
                  'affectsWalletBalance': t.affectsWalletBalance,
                },
              )
              .toList(growable: false),
        },
      );
    } catch (e, st) {
      debugPrint('WalletDutyCache.save failed: $e\n$st');
    }
  }

  static WalletSnapshot? read() {
    try {
      final map = DutyCacheStore.instance.readJsonMap(
        DutyCacheKeys.walletSnapshotJson,
      );
      if (map == null) return null;
      final summaryRaw = map['summary'];
      if (summaryRaw is! Map) return null;
      final summaryMap = Map<String, dynamic>.from(summaryRaw);
      final last = summaryMap['lastCreditedAtUtc'] as String?;
      final typeName = summaryMap['driverType'] as String?;
      final summary = WalletSummary(
        totalEarnedRupees: _asInt(summaryMap['totalEarnedRupees']) ?? 0,
        monthEarningsRupees: _asInt(summaryMap['monthEarningsRupees']) ?? 0,
        lastCreditedAtUtc: last == null ? null : DateTime.tryParse(last)?.toUtc(),
        driverType: typeName == null
            ? null
            : WalletDriverType.values.where((e) => e.name == typeName).firstOrNull,
        monthSalaryRupees: _asInt(summaryMap['monthSalaryRupees']) ?? 0,
        monthSalaryPercentEarningsRupees:
            _asInt(summaryMap['monthSalaryPercentEarningsRupees']) ?? 0,
        monthTotalCompensationRupees:
            _asInt(summaryMap['monthTotalCompensationRupees']),
        lifetimeTripEarningsRupees:
            _asInt(summaryMap['lifetimeTripEarningsRupees']),
      );

      final txRaw = map['transactions'];
      final txs = <WalletTransaction>[];
      if (txRaw is List) {
        for (final row in txRaw.whereType<Map>()) {
          final m = Map<String, dynamic>.from(row);
          final credited = DateTime.tryParse(
            m['creditedAtUtc'] as String? ?? '',
          )?.toUtc();
          if (credited == null) continue;
          final entryName = m['entryType'] as String? ?? 'tripEarning';
          final dirName = m['direction'] as String? ?? 'credit';
          txs.add(
            WalletTransaction(
              id: m['id'] as String?,
              tripCode: m['tripCode'] as String? ?? '',
              routeLabel: m['routeLabel'] as String? ?? '',
              title: m['title'] as String?,
              creditedAtUtc: credited,
              amountRupees: _asInt(m['amountRupees']) ?? 0,
              balanceAfterRupees: _asInt(m['balanceAfterRupees']) ?? 0,
              entryType: WalletEntryType.values
                      .where((e) => e.name == entryName)
                      .firstOrNull ??
                  WalletEntryType.tripEarning,
              direction: WalletLedgerDirection.values
                      .where((e) => e.name == dirName)
                      .firstOrNull ??
                  WalletLedgerDirection.credit,
              affectsWalletBalance: m['affectsWalletBalance'] as bool? ?? true,
            ),
          );
        }
      }

      return WalletSnapshot(summary: summary, transactions: txs);
    } catch (_) {
      return null;
    }
  }

  static int? _asInt(Object? value) {
    if (value is int) return value;
    if (value is num) return value.round();
    return null;
  }
}
