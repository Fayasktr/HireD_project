import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

void main() {
  late FakeWalletRepository repository;
  late WalletController controller;

  final nowUtc = DateTime.utc(2026, 10, 12, 20, 40);

  setUp(() {
    repository = FakeWalletRepository();
    controller = WalletController(LoadDriverWalletUseCase(repository));
  });

  tearDown(() => controller.dispose());

  group('WalletController', () {
    test('should show the credits when the wallet load succeeds', () async {
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

      expect(controller.status, WalletStatus.loaded);
      expect(controller.snapshot?.transactions.single.tripCode, 'HD-1024');
      expect(controller.errorMessage, isNull);
      expect(controller.periodSelectionEnabled, isTrue);
    });

    test('should show the empty state when there are no credits', () async {
      repository.rangeTransactionsResult = const Right([]);

      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

      expect(controller.status, WalletStatus.empty);
      expect(controller.snapshot?.summary.totalEarnedRupees, 48750);
      expect(controller.periodSelectionEnabled, isTrue);
    });

    test(
      'should keep the earnings card when only the ledger fails to load',
      () async {
        repository.rangeTransactionsResult = const Left(
          ServerFailure('Invalid response from server'),
        );

        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        expect(controller.status, WalletStatus.empty);
        expect(controller.snapshot?.summary.totalEarnedRupees, 48750);
        expect(
          controller.transactionsErrorMessage,
          'Invalid response from server',
        );
        expect(controller.errorMessage, isNull);
        expect(controller.periodSelectionEnabled, isTrue);
      },
    );

    test(
      'should show the failure and disable the month filter when the load fails',
      () async {
        repository.earningsResult = const Left(NetworkFailure('offline'));

        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        expect(controller.status, WalletStatus.error);
        expect(controller.errorMessage, 'offline');
        expect(controller.snapshot, isNull);
        expect(controller.periodSelectionEnabled, isFalse);
      },
    );

    test(
      'should load again and clear the error when retry follows a failure',
      () async {
        repository.earningsResult = const Left(NetworkFailure('offline'));
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        repository.earningsResult = Right(octoberSummary);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        expect(controller.status, WalletStatus.loaded);
        expect(controller.errorMessage, isNull);
        expect(repository.earningsCalls, 2);
        expect(repository.rangeCalls, 1);
      },
    );

    test(
      'should call the wallet once when load is tapped twice while in flight',
      () async {
        final gate = Completer<void>();
        repository.gate = () => gate.future;

        final first = controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        final second = controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        expect(controller.status, WalletStatus.loading);
        expect(controller.periodSelectionEnabled, isFalse);

        gate.complete();
        await Future.wait([first, second]);

        expect(repository.earningsCalls, 1);
        expect(repository.rangeCalls, 1);
        expect(controller.status, WalletStatus.loaded);
      },
    );

    test('should reload only the ledger when the period changes', () async {
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      expect(controller.snapshot?.transactions.single.tripCode, 'HD-1024');

      repository.rangeTransactionsResult = Right([
        WalletTransaction(
          tripCode: 'HD-TODAY',
          routeLabel: octoberCredit.routeLabel,
          creditedAtUtc: octoberCredit.creditedAtUtc,
          amountRupees: octoberCredit.amountRupees,
          balanceAfterRupees: octoberCredit.balanceAfterRupees,
          payout: octoberCredit.payout,
        ),
      ]);
      await controller.selectPeriod(WalletPeriod.today);

      expect(controller.period, WalletPeriod.today);
      expect(controller.status, isNot(WalletStatus.loading));
      expect(controller.isTransactionsLoading, isFalse);
      expect(repository.earningsCalls, 1);
      expect(repository.monthTransactionCalls, 0);
      expect(repository.rangeCalls, 2);
      expect(repository.fromUtc, DateTime.utc(2026, 10, 12, 18, 30));
      expect(repository.toUtc, DateTime.utc(2026, 10, 13, 18, 30));
      // Home recent list stays unfiltered.
      expect(controller.snapshot?.transactions.single.tripCode, 'HD-1024');
      expect(controller.ledgerTransactions.single.tripCode, 'HD-TODAY');
      expect(controller.snapshot?.summary.monthEarningsRupees, 4105);
    });

    test(
      'should keep the earnings card status while transactions reload',
      () async {
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        final gate = Completer<void>();
        repository.gate = () => gate.future;
        repository.rangeTransactionsResult = Right([octoberCredit]);

        final pending = controller.selectPeriod(WalletPeriod.today);
        expect(controller.status, WalletStatus.loaded);
        expect(controller.isTransactionsLoading, isTrue);
        expect(controller.snapshot?.summary.monthEarningsRupees, 4105);
        expect(controller.periodSelectionEnabled, isFalse);

        gate.complete();
        await pending;

        expect(controller.isTransactionsLoading, isFalse);
        expect(controller.status, WalletStatus.loaded);
      },
    );

    test('should reload only transactions when a custom range is chosen', () async {
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

      repository.rangeTransactionsResult = Right([octoberCredit]);
      await controller.selectCustomRange(
        startLocalDate: DateTime(2026, 10, 2),
        endLocalDate: DateTime(2026, 10, 5),
      );

      expect(controller.period, WalletPeriod.custom);
      expect(controller.periodLabel, '02 Oct – 05 Oct');
      expect(repository.earningsCalls, 1);
      expect(repository.rangeCalls, 2);
      expect(repository.fromUtc, DateTime.utc(2026, 10, 1, 18, 30));
      expect(repository.toUtc, DateTime.utc(2026, 10, 5, 18, 30));
    });

    test(
      'should reload earnings and transactions without full-screen loading',
      () async {
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        await controller.refresh(nowUtc: nowUtc, utcOffset: istOffset);

        expect(controller.status, WalletStatus.loaded);
        expect(repository.earningsCalls, 2);
        expect(repository.rangeCalls, 2);
        expect(controller.snapshot?.summary.monthEarningsRupees, 4105);
      },
    );

    test(
      'should keep home recent credits when seeding a ledger controller',
      () async {
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        final ledger = WalletController(LoadDriverWalletUseCase(repository))
          ..seedFromHome(controller);

        repository.monthTransactionsResult = const Right([]);
        await ledger.selectPeriod(WalletPeriod.thisMonth);

        expect(controller.snapshot?.transactions.single.tripCode, 'HD-1024');
        expect(ledger.ledgerTransactions, isEmpty);
        expect(ledger.period, WalletPeriod.thisMonth);
        ledger.dispose();
      },
    );

    test(
      'should keep the last snapshot when pull-to-refresh fails',
      () async {
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        repository.earningsResult = const Left(NetworkFailure('offline'));
        await controller.refresh(nowUtc: nowUtc, utcOffset: istOffset);

        expect(controller.status, WalletStatus.loaded);
        expect(controller.snapshot?.summary.totalEarnedRupees, 48750);
        expect(controller.showingCachedOffline, isTrue);
        expect(controller.transactionsErrorMessage, isNull);
      },
    );
  });
}
