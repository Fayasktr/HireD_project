/// Renders credit times in a supplied local offset. No device clock.
class WalletTimeFormatter {
  const WalletTimeFormatter();

  /// `Today, 11:26 AM`, or `Not yet` when [creditedAtUtc] is null.
  String formatLastCredited({
    required DateTime? creditedAtUtc,
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    throw UnimplementedError();
  }

  /// `Today · 11:26 AM`, `Yesterday · 7:32 PM`, or `01 Oct · 2:15 PM`.
  String formatTransactionWhen({
    required DateTime creditedAtUtc,
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    throw UnimplementedError();
  }
}
