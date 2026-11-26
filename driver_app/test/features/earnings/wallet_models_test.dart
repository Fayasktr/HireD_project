import 'package:driver_app/features/earnings/data/models/wallet_earnings_response_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_summary_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transaction_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transactions_response_model.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_salary_info.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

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
      expect(model.summary.driverType, isNull);
      expect(model.summary.isSalaried, isFalse);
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

    test('should accept DECIMAL-as-string money fields from Prisma JSON', () {
      final model = WalletSummaryModel.fromJson({
        'totalEarned': '48750.00',
        'monthEarnings': '4105.50',
        'lastCreditedAt': null,
      });

      expect(model.summary.totalEarnedRupees, 48750);
      expect(model.summary.monthEarningsRupees, 4106);
    });

    test('should read Phase 2 salaried earnings fields when present', () {
      final model = WalletSummaryModel.fromJson(
        salariedEarningsApiJson()['data'] as Map<String, dynamic>,
      );

      expect(model.summary.driverType, WalletDriverType.salaried);
      expect(model.summary.isSalaried, isTrue);
      expect(model.summary.monthSalaryRupees, 25000);
      expect(model.summary.monthEarningsRupees, 4626);
      expect(model.summary.monthTotalCompensationRupees, 29626);
      expect(model.summary.lifetimeTripEarningsRupees, 125000);
      expect(model.summary.salary?.monthlySalaryRupees, 25000);
      expect(model.summary.salary?.salaryPayoutPercent, 25);
      expect(model.summary.salary?.isInformationalOnly, isTrue);
      expect(model.summary.salary?.payrollMonth, '2026-11');
      expect(model.summary.salary?.status, WalletSalaryStatus.accrued);
    });

    test('should read commission earnings with a null salary block', () {
      final model = WalletSummaryModel.fromJson(
        commissionEarningsApiJson()['data'] as Map<String, dynamic>,
      );

      expect(model.summary.driverType, WalletDriverType.commission);
      expect(model.summary.isSalaried, isFalse);
      expect(model.summary.monthSalaryRupees, 0);
      expect(model.summary.monthTotalCompensationRupees, 1850);
      expect(model.summary.salary, isNull);
    });

    test('should prefer monthTripEarnings over monthEarnings when both exist', () {
      final model = WalletSummaryModel.fromJson({
        'totalEarned': 100,
        'monthEarnings': 10,
        'monthTripEarnings': 42,
        'lastCreditedAt': null,
        'driverType': 'OUTSOURCED',
      });

      expect(model.summary.driverType, WalletDriverType.outsourced);
      expect(model.summary.monthEarningsRupees, 42);
    });

    test('should reject a malformed salary object', () {
      expect(
        () => WalletSummaryModel.fromJson({
          'totalEarned': 0,
          'monthEarnings': 0,
          'lastCreditedAt': null,
          'salary': 'not-an-object',
        }),
        throwsFormatException,
      );
    });
  });

  group('WalletEarningsResponseModel.fromJson', () {
    test('should accept nested data maps that are not Map<String, dynamic>', () {
      // Mimics jsonDecode nested maps after Map.from on the root envelope.
      final nested = <dynamic, dynamic>{
        'totalEarned': 100,
        'monthEarnings': 40,
        'lastCreditedAt': null,
        'driverType': 'COMMISSION',
      };
      final model = WalletEarningsResponseModel.fromJson({
        'success': true,
        'message': 'Wallet earnings loaded',
        'data': nested,
      });

      expect(model.summary.totalEarnedRupees, 100);
      expect(model.summary.monthEarningsRupees, 40);
      expect(model.summary.driverType, WalletDriverType.commission);
    });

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

    test('should parse the Phase 2 salaried earnings API sample', () {
      final model = WalletEarningsResponseModel.fromJson(
        salariedEarningsApiJson(),
      );

      expect(model.summary.isSalaried, isTrue);
      expect(model.summary.monthSalaryRupees, 25000);
    });

    test('should parse the Phase 2 commission earnings API sample', () {
      final model = WalletEarningsResponseModel.fromJson(
        commissionEarningsApiJson(),
      );

      expect(model.summary.driverType, WalletDriverType.commission);
      expect(model.summary.salary, isNull);
    });
  });

  group('WalletTransactionModel.fromJson', () {
    test('should read a Phase 1 credit when the payload is complete', () {
      final model = WalletTransactionModel.fromJson({
        'tripCode': 'HD-1024',
        'route': 'Marine Drive → Infopark',
        'creditedAt': '2026-10-13T05:56:00Z',
        'amount': 855,
        'balanceAfter': 4105,
      });

      expect(model.transaction.entryType, WalletEntryType.tripEarning);
      expect(model.transaction.tripCode, 'HD-1024');
      expect(model.transaction.amountRupees, 855);
      expect(model.transaction.balanceAfterRupees, 4105);
      expect(model.transaction.isDebit, isFalse);
      expect(
        model.transaction.creditedAtUtc,
        DateTime.utc(2026, 10, 13, 5, 56),
      );
    });

    test(
      'should reclassify a missing trip code as a titled adjustment row',
      () {
        final model = WalletTransactionModel.fromJson({
          'route': 'Marine Drive → Infopark',
          'creditedAt': '2026-10-13T05:56:00Z',
          'amount': 855,
          'balanceAfter': 4105,
        });

        expect(model.transaction.entryType, WalletEntryType.adjustment);
        expect(model.transaction.title, 'Adjustment');
        expect(model.transaction.amountRupees, 855);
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

    test('should read a salary accrual line without a trip code', () {
      final model = WalletTransactionModel.fromJson({
        'entryType': 'SALARY_ACCRUAL',
        'tripCode': null,
        'route': null,
        'title': 'November salary',
        'creditedAt': '2026-11-01T00:00:00.000Z',
        'amount': 25000,
        'balanceAfter': 4625,
        'affectsWalletBalance': false,
      });

      expect(model.transaction.isSalaryLine, isTrue);
      expect(model.transaction.tripCode, isEmpty);
      expect(model.transaction.title, 'November salary');
      expect(model.transaction.affectsWalletBalance, isFalse);
      expect(model.transaction.amountRupees, 25000);
    });

    test('should default a title when a non-trip row omits one', () {
      final model = WalletTransactionModel.fromJson({
        'entryType': 'PAYOUT',
        'direction': 'DEBIT',
        'tripCode': null,
        'route': null,
        'title': null,
        'creditedAt': '2026-11-15T10:00:00.000Z',
        'amount': 500,
        'balanceAfter': 962.5,
      });

      expect(model.transaction.entryType, WalletEntryType.payout);
      expect(model.transaction.title, 'Payout');
      expect(model.transaction.isDebit, isTrue);
    });

    test(
      'should reclassify trip-typed rows that lack tripCode (legacy All-time rows)',
      () {
        final model = WalletTransactionModel.fromJson({
          'entryType': 'BONUS',
          'direction': 'CREDIT',
          'tripCode': null,
          'route': null,
          'title': null,
          'creditedAt': '2025-06-01T10:00:00.000Z',
          'amount': '100.00',
          'balanceAfter': '100.00',
        });

        expect(model.transaction.entryType, WalletEntryType.adjustment);
        expect(model.transaction.title, 'Adjustment');
        expect(model.transaction.amountRupees, 100);
        expect(model.transaction.balanceAfterRupees, 100);
      },
    );

    test('should accept empty route by falling back to tripCode', () {
      final model = WalletTransactionModel.fromJson({
        'entryType': 'TRIP_EARNING',
        'tripCode': 'HD-LEGACY-1',
        'route': null,
        'creditedAt': '2025-03-01T10:00:00.000Z',
        'amount': 200,
        'balanceAfter': 200,
      });

      expect(model.transaction.routeLabel, 'HD-LEGACY-1');
    });

    test('should read trip payout percent details when present', () {
      final model = WalletTransactionModel.fromJson({
        'entryType': 'TRIP_EARNING',
        'tripCode': 'HD-VC-3368',
        'route': 'Marine Drive → Infopark',
        'creditedAt': '2026-11-22T14:30:00.000Z',
        'amount': 463,
        'balanceAfter': 4625,
        'payout': {
          'chartAmount': 1850,
          'applicablePercent': 25,
          'creditedAmount': 462.5,
          'holdStatus': 'NONE',
        },
      });

      expect(model.transaction.payout?.chartAmountRupees, 1850);
      expect(model.transaction.payout?.applicablePercent, 25);
      expect(model.transaction.payout?.creditedAmountRupees, 463);
      expect(model.transaction.isHeldTrip, isFalse);
    });

    test('should accept outsourced payout with null chart fields', () {
      final model = WalletTransactionModel.fromJson({
        'id': 'txn-out-1',
        'entryType': 'TRIP_EARNING',
        'direction': 'CREDIT',
        'tripCode': 'HD-OUT-1',
        'route': 'A → B',
        'title': null,
        'creditedAt': '2026-11-11T10:00:00.000Z',
        'amount': 750,
        'balanceAfter': 750,
        'affectsWalletBalance': true,
        'driverType': 'OUTSOURCED',
        'payout': {
          'chartAmount': null,
          'applicablePercent': null,
          'creditedAmount': 750,
          'outsourcedShare': 750,
          'isAfterEightPm': false,
          'holdStatus': 'NONE',
          'tripPayoutSnapshotId': 'snap-out',
        },
      });

      expect(model.transaction.payout?.chartAmountRupees, isNull);
      expect(model.transaction.payout?.applicablePercent, isNull);
      expect(model.transaction.payout?.outsourcedShareRupees, 750);
    });

    test('should accept a payout debit without trip identity', () {
      final model = WalletTransactionModel.fromJson({
        'id': 'txn-payout-1',
        'entryType': 'PAYOUT',
        'direction': 'DEBIT',
        'tripCode': null,
        'route': null,
        'title': 'Driver payout settlement',
        'creditedAt': '2026-11-15T10:00:00.000Z',
        'amount': 500,
        'balanceAfter': 962.5,
        'affectsWalletBalance': true,
        'driverType': 'SALARIED',
        'payout': null,
      });

      expect(model.transaction.entryType, WalletEntryType.payout);
      expect(model.transaction.isDebit, isTrue);
      expect(model.transaction.tripCode, isEmpty);
      expect(model.transaction.amountRupees, 500);
      expect(model.transaction.balanceAfterRupees, 963);
    });

    test('should mark held trips from PENDING_REVIEW hold status', () {
      final model = WalletTransactionModel.fromJson({
        'entryType': 'TRIP_EARNING',
        'direction': 'CREDIT',
        'tripCode': 'HD-VC-3370',
        'route': 'Aluva → Kochi',
        'creditedAt': '2026-11-12T10:00:00.000Z',
        'amount': 500,
        'balanceAfter': 1462.5,
        'affectsWalletBalance': false,
        'payout': {
          'chartAmount': 2000,
          'applicablePercent': 25,
          'creditedAmount': 0,
          'holdStatus': 'PENDING_REVIEW',
        },
      });

      expect(model.transaction.isHeldTrip, isTrue);
      expect(model.transaction.affectsWalletBalance, isFalse);
    });

    test('should accept adjustment and deduction titled rows', () {
      final adjustment = WalletTransactionModel.fromJson({
        'entryType': 'ADJUSTMENT',
        'direction': 'CREDIT',
        'tripCode': null,
        'route': null,
        'title': 'Manual adjustment',
        'creditedAt': '2026-11-01T10:00:00.000Z',
        'amount': 100,
        'balanceAfter': 100,
      });
      final deduction = WalletTransactionModel.fromJson({
        'entryType': 'DEDUCTION',
        'direction': 'DEBIT',
        'tripCode': null,
        'route': null,
        'title': 'Penalty deduction',
        'creditedAt': '2026-11-02T10:00:00.000Z',
        'amount': 50,
        'balanceAfter': 50,
      });

      expect(adjustment.transaction.entryType, WalletEntryType.adjustment);
      expect(deduction.transaction.entryType, WalletEntryType.deduction);
      expect(deduction.transaction.isDebit, isTrue);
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

    test('should parse the salaried ledger sample from the API doc', () {
      final model = WalletTransactionsResponseModel.fromJson(
        salariedTransactionsApiJson(),
      );

      expect(model.transactions, hasLength(4));
      expect(model.transactions[0].isDebit, isTrue);
      expect(model.transactions[0].entryType, WalletEntryType.payout);
      expect(model.transactions[1].isHeldTrip, isTrue);
      expect(model.transactions[2].amountRupees, 463);
      expect(model.transactions[2].payout?.applicablePercent, 25);
      expect(model.transactions[3].isSalaryLine, isTrue);
    });

    test(
      'should parse an All-time mix of current and legacy ledger rows',
      () {
        final model = WalletTransactionsResponseModel.fromJson({
          'success': true,
          'data': {
            'transactions': [
              {
                'id': 42,
                'entryType': 'TRIP_EARNING',
                'tripCode': 'HD-NOW',
                'route': 'A → B',
                'creditedAt': '2026-11-22T10:00:00.000Z',
                'amount': 462.5,
                'balanceAfter': 1462.5,
                'payout': {
                  'chartAmount': '1850.00',
                  'applicablePercent': '25',
                  'creditedAmount': '462.50',
                  'holdStatus': 'NONE',
                },
              },
              {
                'entryType': 'SALARY',
                'tripCode': null,
                'route': null,
                'title': null,
                'creditedAt': '2025-10-31T18:30:00.000Z',
                'amount': '25000.00',
                'balanceAfter': '1000.00',
                'affectsWalletBalance': false,
              },
              {
                'entryType': 'INCENTIVE',
                'direction': 'CREDIT',
                'tripCode': null,
                'route': null,
                'creditedAt': '2025-01-15T10:00:00.000Z',
                'amount': '50',
                'balanceAfter': '50',
              },
            ],
          },
        });

        expect(model.transactions, hasLength(3));
        expect(model.transactions[0].tripCode, 'HD-NOW');
        expect(model.transactions[0].amountRupees, 463);
        expect(model.transactions[0].id, '42');
        expect(model.transactions[1].isSalaryLine, isTrue);
        expect(model.transactions[1].title, 'Salary');
        expect(model.transactions[2].entryType, WalletEntryType.adjustment);
        expect(model.transactions[2].title, 'Adjustment');
      },
    );
  });
}
