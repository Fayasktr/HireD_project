import 'package:driver_app/core/cache/duty_cache_keys.dart';
import 'package:driver_app/core/cache/duty_cache_store.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_salary_info.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:flutter/foundation.dart';

/// Persists wallet **card** summary only (no transaction rows) for offline open.
abstract final class WalletDutyCache {
  static Future<void> saveSummary(WalletSummary summary) async {
    try {
      await DutyCacheStore.instance.writeJson(
        DutyCacheKeys.walletSnapshotJson,
        {
          'summary': {
            'totalEarnedRupees': summary.totalEarnedRupees,
            'monthEarningsRupees': summary.monthEarningsRupees,
            'lastCreditedAtUtc':
                summary.lastCreditedAtUtc?.toIso8601String(),
            'driverType': summary.driverType?.name,
            'monthSalaryRupees': summary.monthSalaryRupees,
            'monthSalaryPercentEarningsRupees':
                summary.monthSalaryPercentEarningsRupees,
            'monthTotalCompensationRupees':
                summary.monthTotalCompensationRupees,
            'lifetimeTripEarningsRupees': summary.lifetimeTripEarningsRupees,
            if (summary.salary != null)
              'salary': {
                'monthlySalaryRupees': summary.salary!.monthlySalaryRupees,
                'salaryPayoutPercent': summary.salary!.salaryPayoutPercent,
                'isInformationalOnly': summary.salary!.isInformationalOnly,
                'payrollMonth': summary.salary!.payrollMonth,
                'status': summary.salary!.status.name,
              },
          },
        },
      );
    } catch (e, st) {
      debugPrint('WalletDutyCache.saveSummary failed: $e\n$st');
    }
  }

  /// Legacy alias — summary only.
  static Future<void> save(WalletSnapshot snapshot) =>
      saveSummary(snapshot.summary);

  static WalletSnapshot? read() {
    final summary = readSummary();
    if (summary == null) return null;
    return WalletSnapshot(summary: summary, transactions: const []);
  }

  static WalletSummary? readSummary() {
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
      final salaryRaw = summaryMap['salary'];
      WalletSalaryInfo? salary;
      if (salaryRaw is Map) {
        final s = Map<String, dynamic>.from(salaryRaw);
        salary = WalletSalaryInfo(
          monthlySalaryRupees: _asInt(s['monthlySalaryRupees']) ?? 0,
          salaryPayoutPercent: _asDouble(s['salaryPayoutPercent']) ?? 0,
          isInformationalOnly: s['isInformationalOnly'] as bool? ?? true,
          payrollMonth: s['payrollMonth'] as String?,
          status: WalletSalaryStatus.values
                  .where((e) => e.name == s['status'])
                  .firstOrNull ??
              WalletSalaryStatus.notApplicable,
        );
      }

      return WalletSummary(
        totalEarnedRupees: _asInt(summaryMap['totalEarnedRupees']) ?? 0,
        monthEarningsRupees: _asInt(summaryMap['monthEarningsRupees']) ?? 0,
        lastCreditedAtUtc:
            last == null ? null : DateTime.tryParse(last)?.toUtc(),
        driverType: typeName == null
            ? null
            : WalletDriverType.values
                .where((e) => e.name == typeName)
                .firstOrNull,
        monthSalaryRupees: _asInt(summaryMap['monthSalaryRupees']) ?? 0,
        monthSalaryPercentEarningsRupees:
            _asInt(summaryMap['monthSalaryPercentEarningsRupees']) ?? 0,
        monthTotalCompensationRupees:
            _asInt(summaryMap['monthTotalCompensationRupees']),
        lifetimeTripEarningsRupees:
            _asInt(summaryMap['lifetimeTripEarningsRupees']),
        salary: salary,
      );
    } catch (_) {
      return null;
    }
  }

  static int? _asInt(Object? value) {
    if (value is int) return value;
    if (value is num) return value.round();
    return null;
  }

  static double? _asDouble(Object? value) {
    if (value is double) return value;
    if (value is num) return value.toDouble();
    return null;
  }
}
