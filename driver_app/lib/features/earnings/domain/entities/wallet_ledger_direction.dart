/// Sign of a wallet ledger movement.
enum WalletLedgerDirection {
  credit,
  debit;

  static WalletLedgerDirection parse(Object? raw) {
    if (raw is! String) return WalletLedgerDirection.credit;
    return switch (raw.trim().toUpperCase()) {
      'DEBIT' => WalletLedgerDirection.debit,
      _ => WalletLedgerDirection.credit,
    };
  }

  bool get isDebit => this == WalletLedgerDirection.debit;
}
