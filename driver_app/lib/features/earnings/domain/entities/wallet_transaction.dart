/// One trip share credited to the signed-in driver.
class WalletTransaction {
  const WalletTransaction({
    required this.tripCode,
    required this.routeLabel,
    required this.creditedAtUtc,
    required this.amountRupees,
    required this.balanceAfterRupees,
  });

  final String tripCode;
  final String routeLabel;
  final DateTime creditedAtUtc;
  final int amountRupees;
  final int balanceAfterRupees;
}
