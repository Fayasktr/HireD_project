/// Inclusive-exclusive UTC bounds for the driver's local calendar month.
class WalletMonthWindow {
  const WalletMonthWindow({required this.fromUtc, required this.toUtc});

  final DateTime fromUtc;
  final DateTime toUtc;

  static WalletMonthWindow forInstant({
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    throw UnimplementedError();
  }
}
