/// Ledger line kind for Phase 2 wallet transactions.
enum WalletEntryType {
  tripEarning,
  salaryAccrual,
  payout,
  adjustment,
  deduction;

  static WalletEntryType parse(Object? raw) {
    if (raw is! String || raw.trim().isEmpty) {
      return WalletEntryType.tripEarning;
    }
    return switch (raw.trim().toUpperCase()) {
      'TRIP_EARNING' || 'TRIP' => WalletEntryType.tripEarning,
      'SALARY_ACCRUAL' || 'SALARY' => WalletEntryType.salaryAccrual,
      'PAYOUT' || 'WITHDRAWAL' => WalletEntryType.payout,
      'ADJUSTMENT' || 'ADJUST' => WalletEntryType.adjustment,
      'DEDUCTION' || 'PENALTY' => WalletEntryType.deduction,
      // Unknown labels fall back to trip; [WalletTransactionModel] reclassifies
      // when trip identity is missing so All-time ledgers do not hard-fail.
      _ => WalletEntryType.tripEarning,
    };
  }

  bool get isSalary => this == WalletEntryType.salaryAccrual;

  /// Trip rows require `tripCode` / `route`; salary/payout/etc. use `title`.
  bool get requiresTripIdentity => this == WalletEntryType.tripEarning;
}
