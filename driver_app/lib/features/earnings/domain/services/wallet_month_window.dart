import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/services/wallet_period_window.dart';

/// Inclusive-exclusive UTC bounds for the driver's local calendar month.
///
/// Prefer [WalletPeriodWindow.forPeriod]. Kept for existing month-focused tests.
class WalletMonthWindow {
  const WalletMonthWindow({required this.fromUtc, required this.toUtc});

  final DateTime fromUtc;
  final DateTime toUtc;

  static WalletMonthWindow forInstant({
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    final window = WalletPeriodWindow.forPeriod(
      period: WalletPeriod.thisMonth,
      nowUtc: nowUtc,
      utcOffset: utcOffset,
    );
    return WalletMonthWindow(fromUtc: window.fromUtc, toUtc: window.toUtc);
  }
}
