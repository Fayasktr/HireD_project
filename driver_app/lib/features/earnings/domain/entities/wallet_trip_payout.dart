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

  String get _normalizedHold => (holdStatus ?? '').trim().toUpperCase();

  /// Backend `PENDING_REVIEW` — trip earning waiting on odometer/admin review.
  bool get isHeld => _normalizedHold == 'PENDING_REVIEW';

  /// Backend `REJECTED` — trip earning will not credit the wallet.
  bool get isRejected => _normalizedHold == 'REJECTED';
}
