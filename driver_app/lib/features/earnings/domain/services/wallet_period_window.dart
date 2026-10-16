import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';

/// Inclusive-exclusive UTC bounds for a [WalletPeriod].
class WalletPeriodWindow {
  const WalletPeriodWindow({required this.fromUtc, required this.toUtc});

  final DateTime fromUtc;
  final DateTime toUtc;

  /// Earliest credit time accepted for [WalletPeriod.allTime].
  static final DateTime allTimeFromUtc = DateTime.utc(1970, 1, 1);

  static WalletPeriodWindow forPeriod({
    required WalletPeriod period,
    required DateTime nowUtc,
    required Duration utcOffset,
  }) {
    final localWall = nowUtc.toUtc().add(utcOffset);
    final dayStartLocal = DateTime.utc(
      localWall.year,
      localWall.month,
      localWall.day,
    );

    switch (period) {
      case WalletPeriod.today:
        return _window(
          startLocal: dayStartLocal,
          endLocal: dayStartLocal.add(const Duration(days: 1)),
          utcOffset: utcOffset,
        );
      case WalletPeriod.thisWeek:
        final daysFromMonday = localWall.weekday - DateTime.monday;
        final weekStartLocal = dayStartLocal.subtract(
          Duration(days: daysFromMonday),
        );
        return _window(
          startLocal: weekStartLocal,
          endLocal: weekStartLocal.add(const Duration(days: 7)),
          utcOffset: utcOffset,
        );
      case WalletPeriod.thisMonth:
        final monthStartLocal = DateTime.utc(localWall.year, localWall.month);
        final nextMonthStartLocal = DateTime.utc(
          localWall.year,
          localWall.month + 1,
        );
        return _window(
          startLocal: monthStartLocal,
          endLocal: nextMonthStartLocal,
          utcOffset: utcOffset,
        );
      case WalletPeriod.allTime:
        return WalletPeriodWindow(
          fromUtc: allTimeFromUtc,
          toUtc: dayStartLocal.add(const Duration(days: 1)).subtract(utcOffset),
        );
    }
  }

  static WalletPeriodWindow _window({
    required DateTime startLocal,
    required DateTime endLocal,
    required Duration utcOffset,
  }) {
    return WalletPeriodWindow(
      fromUtc: startLocal.subtract(utcOffset),
      toUtc: endLocal.subtract(utcOffset),
    );
  }
}
