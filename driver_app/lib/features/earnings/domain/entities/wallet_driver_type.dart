/// Phase 2 driver payout classification from wallet earnings.
enum WalletDriverType {
  salaried,
  commission,
  outsourced;

  static WalletDriverType? tryParse(Object? raw) {
    if (raw is! String) return null;
    return switch (raw.trim().toUpperCase()) {
      'SALARIED' => WalletDriverType.salaried,
      'COMMISSION' => WalletDriverType.commission,
      'OUTSOURCED' => WalletDriverType.outsourced,
      _ => null,
    };
  }
}
