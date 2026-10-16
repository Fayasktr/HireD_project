/// Inclusive-exclusive UTC bounds for the driver's local calendar month.
class WalletMonthWindow {
  const WalletMonthWindow({required this.fromUtc, required this.toUtc});

  final DateTime fromUtc;
  final DateTime toUtc;

  static WalletMonthWindow forInstant({
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    final localWall = nowUtc.toUtc().add(utcOffset);
    final monthStartLocal = DateTime.utc(localWall.year, localWall.month);
    final nextMonthStartLocal = DateTime.utc(
      localWall.year,
      localWall.month + 1,
    );

    return WalletMonthWindow(
      fromUtc: monthStartLocal.subtract(utcOffset),
      toUtc: nextMonthStartLocal.subtract(utcOffset),
    );
  }
}
