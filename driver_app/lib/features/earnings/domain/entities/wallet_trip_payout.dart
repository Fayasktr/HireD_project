/// Optional Phase 2 payout breakdown attached to a trip credit.
class WalletTripPayout {
  const WalletTripPayout({
    required this.creditedAmountRupees,
    this.chartAmountRupees,
    this.applicablePercent,
    this.outsourcedShareRupees,
    this.isAfterEightPm = false,
    this.holdStatus,
  });

  /// Null for outsourced trips that have no chart amount.
  final int? chartAmountRupees;

  /// Null for outsourced trips; typically `100` commission / `%` salaried.
  final double? applicablePercent;

  final int creditedAmountRupees;
  final int? outsourcedShareRupees;
  final bool isAfterEightPm;
  final String? holdStatus;

  bool get isHeld =>
      holdStatus != null &&
      holdStatus!.isNotEmpty &&
      holdStatus!.toUpperCase() != 'NONE';
}
