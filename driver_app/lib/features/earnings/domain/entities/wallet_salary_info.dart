/// Informational salary block for salaried drivers (FR-705).
class WalletSalaryInfo {
  const WalletSalaryInfo({
    required this.monthlySalaryRupees,
    required this.salaryPayoutPercent,
    required this.isInformationalOnly,
    required this.payrollMonth,
    required this.status,
  });

  final int monthlySalaryRupees;
  final double salaryPayoutPercent;
  final bool isInformationalOnly;
  final String? payrollMonth;
  final WalletSalaryStatus status;
}

enum WalletSalaryStatus {
  accrued,
  paid,
  onHold,
  notApplicable;

  static WalletSalaryStatus parse(Object? raw) {
    if (raw is! String) return WalletSalaryStatus.notApplicable;
    return switch (raw.trim().toUpperCase()) {
      'ACCRUED' => WalletSalaryStatus.accrued,
      'PAID' => WalletSalaryStatus.paid,
      'ON_HOLD' => WalletSalaryStatus.onHold,
      'NOT_APPLICABLE' => WalletSalaryStatus.notApplicable,
      _ => WalletSalaryStatus.notApplicable,
    };
  }
}
