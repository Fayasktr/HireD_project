import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_salary_info.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';

class WalletSummaryModel {
  const WalletSummaryModel(this.summary);

  final WalletSummary summary;

  factory WalletSummaryModel.fromJson(Map<String, dynamic> json) {
    final totalEarned = _requireInt(json['totalEarned'], 'totalEarned');
    final monthEarnings = _requireInt(json['monthEarnings'], 'monthEarnings');
    final monthTrip = _optionalInt(json['monthTripEarnings']) ?? monthEarnings;
    final monthSalary = _optionalInt(json['monthSalaryAmount']) ?? 0;
    final monthPercent =
        _optionalInt(json['monthSalaryPercentEarnings']) ?? 0;
    final monthTotal =
        _optionalInt(json['monthTotalCompensation']) ??
        (monthSalary + monthTrip);
    final lifetimeTrip =
        _optionalInt(json['lifetimeTripEarnings']) ?? totalEarned;

    return WalletSummaryModel(
      WalletSummary(
        totalEarnedRupees: totalEarned,
        monthEarningsRupees: monthTrip,
        lastCreditedAtUtc: _optionalDate(json['lastCreditedAt']),
        driverType: WalletDriverType.tryParse(json['driverType']),
        monthSalaryRupees: monthSalary,
        monthSalaryPercentEarningsRupees: monthPercent,
        monthTotalCompensationRupees: monthTotal,
        lifetimeTripEarningsRupees: lifetimeTrip,
        salary: _optionalSalary(json['salary']),
      ),
    );
  }
}

WalletSalaryInfo? _optionalSalary(Object? raw) {
  if (raw == null) return null;
  if (raw is! Map) {
    throw const FormatException('Invalid salary');
  }
  final map = Map<String, dynamic>.from(raw);

  final percentRaw = map['salaryPayoutPercent'];
  final percent = switch (percentRaw) {
    null => 0.0,
    num value => value.toDouble(),
    String value => double.tryParse(value.trim()) ??
        (throw const FormatException('Invalid salaryPayoutPercent')),
    _ => throw const FormatException('Invalid salaryPayoutPercent'),
  };

  final informational = map['isInformationalOnly'];
  if (informational != null && informational is! bool) {
    throw const FormatException('Invalid isInformationalOnly');
  }

  final payrollMonth = map['payrollMonth'];
  if (payrollMonth != null && payrollMonth is! String) {
    throw const FormatException('Invalid payrollMonth');
  }

  return WalletSalaryInfo(
    monthlySalaryRupees: _requireInt(map['monthlySalary'], 'monthlySalary'),
    salaryPayoutPercent: percent,
    isInformationalOnly: informational as bool? ?? true,
    payrollMonth: payrollMonth as String?,
    status: WalletSalaryStatus.parse(map['status']),
  );
}

DateTime? _optionalDate(Object? value) {
  if (value == null) return null;
  if (value is! String || value.isEmpty) {
    throw const FormatException('Invalid lastCreditedAt');
  }
  final parsed = DateTime.tryParse(value);
  if (parsed == null) {
    throw const FormatException('Invalid lastCreditedAt');
  }
  return parsed.toUtc();
}

int _requireInt(Object? value, String field) {
  final parsed = _asNum(value);
  if (parsed != null) return parsed.round();
  throw FormatException('Invalid $field');
}

int? _optionalInt(Object? value) {
  if (value == null) return null;
  final parsed = _asNum(value);
  if (parsed != null) return parsed.round();
  throw const FormatException('Invalid optional int');
}

num? _asNum(Object? value) {
  if (value is num) return value;
  if (value is String) return num.tryParse(value.trim());
  return null;
}
