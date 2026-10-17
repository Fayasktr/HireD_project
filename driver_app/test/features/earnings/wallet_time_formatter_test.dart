import 'package:driver_app/features/earnings/domain/services/wallet_time_formatter.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

void main() {
  const formatter = WalletTimeFormatter();
  final nowUtc = DateTime.utc(2026, 10, 13, 6);

  group('WalletTimeFormatter.formatLastCredited', () {
    test('should say Not yet when the driver has never been credited', () {
      expect(
        formatter.formatLastCredited(
          creditedAtUtc: null,
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
        'Not yet',
      );
    });

    test('should label the same local day as Today with a comma', () {
      expect(
        formatter.formatLastCredited(
          creditedAtUtc: DateTime.utc(2026, 10, 13, 5, 56),
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
        'Today, 11:26 AM',
      );
    });
  });

  group('WalletTimeFormatter.formatTransactionWhen', () {
    test('should label the same local day with a middle dot', () {
      expect(
        formatter.formatTransactionWhen(
          creditedAtUtc: DateTime.utc(2026, 10, 13, 5, 56),
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
        'Today · 11:26 AM',
      );
    });

    test('should label the previous local day as Yesterday', () {
      expect(
        formatter.formatTransactionWhen(
          creditedAtUtc: DateTime.utc(2026, 10, 12, 14, 2),
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
        'Yesterday · 7:32 PM',
      );
    });

    test('should use the local calendar date when the credit is older', () {
      expect(
        formatter.formatTransactionWhen(
          creditedAtUtc: DateTime.utc(2026, 10, 1, 8, 45),
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
        '01 Oct · 2:15 PM',
      );
    });

    test('should use 12:00 AM when the local time is midnight', () {
      expect(
        formatter.formatTransactionWhen(
          creditedAtUtc: DateTime.utc(2026, 10, 12, 18, 30),
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
        'Today · 12:00 AM',
      );
    });

    test('should use 12:00 PM when the local time is noon', () {
      expect(
        formatter.formatTransactionWhen(
          creditedAtUtc: DateTime.utc(2026, 10, 13, 6, 30),
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
        'Today · 12:00 PM',
      );
    });

    test(
      'should move the label to the previous local day when the offset crosses midnight',
      () {
        expect(
          formatter.formatTransactionWhen(
            creditedAtUtc: DateTime.utc(2026, 10, 13, 2),
            nowUtc: DateTime.utc(2026, 10, 13, 10),
            utcOffset: const Duration(hours: -4),
          ),
          'Yesterday · 10:00 PM',
        );
      },
    );
  });
}
