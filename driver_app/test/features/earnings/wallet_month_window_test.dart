import 'package:driver_app/features/earnings/domain/services/wallet_month_window.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

void main() {
  // 1 Oct 2026 00:00 IST == 30 Sep 2026 18:30 UTC.
  final octoberStartUtc = DateTime.utc(2026, 9, 30, 18, 30);
  // 1 Nov 2026 00:00 IST == 31 Oct 2026 18:30 UTC.
  final novemberStartUtc = DateTime.utc(2026, 10, 31, 18, 30);
  // 1 Sep 2026 00:00 IST == 31 Aug 2026 18:30 UTC.
  final septemberStartUtc = DateTime.utc(2026, 8, 31, 18, 30);

  group('WalletMonthWindow', () {
    test('should cover October when now is mid-month in IST', () {
      final window = WalletMonthWindow.forInstant(
        nowUtc: DateTime.utc(2026, 10, 12, 20, 40),
        utcOffset: istOffset,
      );

      expect(window.fromUtc, octoberStartUtc);
      expect(window.toUtc, novemberStartUtc);
    });

    test('should include the first instant of the local month', () {
      final window = WalletMonthWindow.forInstant(
        nowUtc: octoberStartUtc,
        utcOffset: istOffset,
      );

      expect(window.fromUtc, octoberStartUtc);
      expect(window.fromUtc.isAtSameMomentAs(octoberStartUtc), isTrue);
    });

    test(
      'should start a new month when now is the first instant of November',
      () {
        final window = WalletMonthWindow.forInstant(
          nowUtc: novemberStartUtc,
          utcOffset: istOffset,
        );

        expect(window.fromUtc, novemberStartUtc);
        expect(window.fromUtc.isBefore(octoberStartUtc), isFalse);
        expect(window.fromUtc.isAtSameMomentAs(octoberStartUtc), isFalse);
      },
    );

    test('should end at October when now is the last instant of September', () {
      final lastSeptemberUtc = octoberStartUtc.subtract(
        const Duration(milliseconds: 1),
      );

      final window = WalletMonthWindow.forInstant(
        nowUtc: lastSeptemberUtc,
        utcOffset: istOffset,
      );

      expect(window.fromUtc, septemberStartUtc);
      expect(window.toUtc, octoberStartUtc);
    });
  });
}
