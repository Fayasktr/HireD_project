import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/services/wallet_period_window.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

void main() {
  // 13 Oct 2026 02:10 IST — a Tuesday.
  final nowUtc = DateTime.utc(2026, 10, 12, 20, 40);

  // Local day 13 Oct 2026.
  final dayStartUtc = DateTime.utc(2026, 10, 12, 18, 30);
  final nextDayStartUtc = DateTime.utc(2026, 10, 13, 18, 30);

  // ISO week starts Monday 12 Oct 2026 00:00 IST.
  final weekStartUtc = DateTime.utc(2026, 10, 11, 18, 30);
  final nextWeekStartUtc = DateTime.utc(2026, 10, 18, 18, 30);

  // October 2026.
  final octoberStartUtc = DateTime.utc(2026, 9, 30, 18, 30);
  final novemberStartUtc = DateTime.utc(2026, 10, 31, 18, 30);

  group('WalletPeriodWindow', () {
    test('should cover the local day when period is today', () {
      final window = WalletPeriodWindow.forPeriod(
        period: WalletPeriod.today,
        nowUtc: nowUtc,
        utcOffset: istOffset,
      );

      expect(window.fromUtc, dayStartUtc);
      expect(window.toUtc, nextDayStartUtc);
    });

    test('should cover the ISO week when period is this week', () {
      final window = WalletPeriodWindow.forPeriod(
        period: WalletPeriod.thisWeek,
        nowUtc: nowUtc,
        utcOffset: istOffset,
      );

      expect(window.fromUtc, weekStartUtc);
      expect(window.toUtc, nextWeekStartUtc);
    });

    test('should cover the local month when period is this month', () {
      final window = WalletPeriodWindow.forPeriod(
        period: WalletPeriod.thisMonth,
        nowUtc: nowUtc,
        utcOffset: istOffset,
      );

      expect(window.fromUtc, octoberStartUtc);
      expect(window.toUtc, novemberStartUtc);
    });

    test(
      'should start at epoch and end after today when period is all time',
      () {
        final window = WalletPeriodWindow.forPeriod(
          period: WalletPeriod.allTime,
          nowUtc: nowUtc,
          utcOffset: istOffset,
        );

        expect(window.fromUtc, WalletPeriodWindow.allTimeFromUtc);
        expect(window.toUtc, nextDayStartUtc);
      },
    );

    test('should cover inclusive local days when period is a custom range', () {
      final window = WalletPeriodWindow.forCustomRange(
        startLocalDate: DateTime.utc(2026, 10, 1),
        endLocalDate: DateTime.utc(2026, 10, 5),
        utcOffset: istOffset,
      );

      // 1 Oct 00:00 IST → 6 Oct 00:00 IST (exclusive end).
      expect(window.fromUtc, DateTime.utc(2026, 9, 30, 18, 30));
      expect(window.toUtc, DateTime.utc(2026, 10, 5, 18, 30));
    });

    test('should reject forPeriod when period is custom', () {
      expect(
        () => WalletPeriodWindow.forPeriod(
          period: WalletPeriod.custom,
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
        throwsArgumentError,
      );
    });
  });
}
