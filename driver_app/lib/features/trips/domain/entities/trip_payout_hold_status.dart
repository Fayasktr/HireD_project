/// Wallet payout hold after close when odometer/GPS discrepancy is flagged.
enum TripPayoutHoldStatus {
  none,
  held,
  released;

  static const TripPayoutHoldStatus apiDefault = TripPayoutHoldStatus.none;

  String get apiValue => switch (this) {
        TripPayoutHoldStatus.none => 'NONE',
        // Backend Phase 2 uses PENDING_REVIEW when km discrepancy holds payout.
        TripPayoutHoldStatus.held => 'PENDING_REVIEW',
        TripPayoutHoldStatus.released => 'RELEASED',
      };

  static TripPayoutHoldStatus fromApi(String? raw) {
    switch (raw?.toUpperCase()) {
      case 'PENDING_REVIEW':
      case 'HELD':
        return TripPayoutHoldStatus.held;
      case 'RELEASED':
        return TripPayoutHoldStatus.released;
      case 'NONE':
      default:
        return apiDefault;
    }
  }
}
