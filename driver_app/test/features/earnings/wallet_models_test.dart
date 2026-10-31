import 'package:driver_app/features/earnings/data/models/wallet_earnings_response_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_summary_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transaction_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transactions_response_model.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('WalletSummaryModel.fromJson', () {
    test('should read the totals when the payload is complete', () {
      final model = WalletSummaryModel.fromJson({
        'totalEarned': 48750,
        'monthEarnings': 4105,
        'lastCreditedAt': '2026-10-13T05:56:00Z',
      });

      expect(model.summary.totalEarnedRupees, 48750);
      expect(model.summary.monthEarningsRupees, 4105);
      expect(
        model.summary.lastCreditedAtUtc,
        DateTime.utc(2026, 10, 13, 5, 56),
      );
    });

    test('should parse and round decimal amounts correctly', () {
      final model = WalletSummaryModel.fromJson({
        'totalEarned': 10427.5,
        'monthEarnings': 0.0,
        'lastCreditedAt': '2026-10-13T05:56:00Z',
      });

      expect(model.summary.totalEarnedRupees, 10428);
      expect(model.summary.monthEarningsRupees, 0);
    });

    test('should allow a null last credit when the driver has no credits', () {
      final model = WalletSummaryModel.fromJson({
        'totalEarned': 0,
        'monthEarnings': 0,
        'lastCreditedAt': null,
      });

      expect(model.summary.lastCreditedAtUtc, isNull);
    });

    test('should keep a negative total for the use case to reject', () {
      final model = WalletSummaryModel.fromJson({
        'totalEarned': -1,
        'monthEarnings': 0,
        'lastCreditedAt': null,
      });

      expect(model.summary.totalEarnedRupees, -1);
    });

    test('should reject a missing total when the payload is incomplete', () {
      expect(
        () => WalletSummaryModel.fromJson({'monthEarnings': 0}),
        throwsFormatException,
      );
    });

    test(
      'should reject a string amount when the payload has the wrong type',
      () {
        expect(
          () => WalletSummaryModel.fromJson({
            'totalEarned': '48750',
            'monthEarnings': 4105,
            'lastCreditedAt': null,
          }),
          throwsFormatException,
        );
      },
    );
  });

  group('WalletEarningsResponseModel.fromJson', () {
    test('should read summary fields from the data object', () {
      final model = WalletEarningsResponseModel.fromJson({
        'success': true,
        'message': 'Wallet earnings loaded',
        'data': {
          'totalEarned': 48750,
          'monthEarnings': 4105,
          'lastCreditedAt': '2026-10-13T05:56:00.000Z',
        },
      });

      expect(model.summary.totalEarnedRupees, 48750);
      expect(model.summary.monthEarningsRupees, 4105);
      expect(model.summary.lastCreditedAtUtc, DateTime.utc(2026, 10, 13, 5, 56));
    });
  });

  group('WalletTransactionModel.fromJson', () {
    test('should read a credit when the payload is complete', () {
      final model = WalletTransactionModel.fromJson({
        'tripCode': 'HD-1024',
        'route': 'Marine Drive → Infopark',
        'creditedAt': '2026-10-13T05:56:00Z',
        'amount': 855,
        'balanceAfter': 4105,
      });

      expect(model.transaction.tripCode, 'HD-1024');
      expect(model.transaction.amountRupees, 855);
      expect(model.transaction.balanceAfterRupees, 4105);
      expect(
        model.transaction.creditedAtUtc,
        DateTime.utc(2026, 10, 13, 5, 56),
      );
    });

    test(
      'should reject a missing trip code when the payload is incomplete',
      () {
        expect(
          () => WalletTransactionModel.fromJson({
            'route': 'Marine Drive → Infopark',
            'creditedAt': '2026-10-13T05:56:00Z',
            'amount': 855,
            'balanceAfter': 4105,
          }),
          throwsFormatException,
        );
      },
    );

    test('should reject a null amount when the payload is malformed', () {
      expect(
        () => WalletTransactionModel.fromJson({
          'tripCode': 'HD-1024',
          'route': 'Marine Drive → Infopark',
          'creditedAt': '2026-10-13T05:56:00Z',
          'amount': null,
          'balanceAfter': 4105,
        }),
        throwsFormatException,
      );
    });
  });

  group('WalletTransactionsResponseModel.fromJson', () {
    test('should read transactions and ignore root-level totals', () {
      final model = WalletTransactionsResponseModel.fromJson({
        'success': true,
        'message': 'Wallet transactions loaded',
        'totalEarned': 99999,
        'monthEarnings': 1,
        'lastCreditedAt': '2026-10-13T05:56:00.000Z',
        'data': {
          'transactions': [
            {
              'tripCode': 'HD-1024',
              'route': 'Marine Drive → Infopark',
              'creditedAt': '2026-10-13T05:56:00.000Z',
              'amount': 855,
              'balanceAfter': 20000,
            },
          ],
        },
      });

      expect(model.transactions.single.tripCode, 'HD-1024');
      expect(model.transactions.single.amountRupees, 855);
    });

    test('should allow an empty transaction list', () {
      final model = WalletTransactionsResponseModel.fromJson({
        'totalEarned': 0,
        'monthEarnings': 0,
        'lastCreditedAt': null,
        'data': {'transactions': <Object>[]},
      });

      expect(model.transactions, isEmpty);
    });
  });
}
