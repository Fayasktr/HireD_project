/// Totals for the signed-in driver. Amounts are whole rupees.
class WalletSummary {
  const WalletSummary({
    required this.totalEarnedRupees,
    required this.monthEarningsRupees,
    required this.lastCreditedAtUtc,
  });

  final int totalEarnedRupees;
  final int monthEarningsRupees;
  final DateTime? lastCreditedAtUtc;
}
