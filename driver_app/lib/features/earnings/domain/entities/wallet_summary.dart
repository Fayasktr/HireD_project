import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_salary_info.dart';

/// Totals for the signed-in driver. Amounts are whole rupees.
class WalletSummary {
  const WalletSummary({
    required this.totalEarnedRupees,
    required this.monthEarningsRupees,
    required this.lastCreditedAtUtc,
    this.driverType,
    this.monthSalaryRupees = 0,
    this.monthSalaryPercentEarningsRupees = 0,
    int? monthTotalCompensationRupees,
    int? lifetimeTripEarningsRupees,
    this.salary,
  }) : monthTotalCompensationRupees =
           monthTotalCompensationRupees ?? monthEarningsRupees,
       lifetimeTripEarningsRupees =
           lifetimeTripEarningsRupees ?? totalEarnedRupees;

  /// Lifetime withdrawable / trip-credit total (Phase 1 `totalEarned`).
  final int totalEarnedRupees;

  /// Current IST month trip credits only (never includes salary).
  final int monthEarningsRupees;

  final DateTime? lastCreditedAtUtc;

  /// Null when the backend still returns Phase 1-only earnings.
  final WalletDriverType? driverType;

  /// Salaried monthly salary for the current payroll month; else 0.
  final int monthSalaryRupees;

  /// Salaried % of chart trip credits this month; else 0.
  final int monthSalaryPercentEarningsRupees;

  /// Display total: salary + trip credits for salaried; trips otherwise.
  final int monthTotalCompensationRupees;

  /// Lifetime trip/wallet credits (defaults to [totalEarnedRupees]).
  final int lifetimeTripEarningsRupees;

  final WalletSalaryInfo? salary;

  bool get isSalaried => driverType == WalletDriverType.salaried;
}
