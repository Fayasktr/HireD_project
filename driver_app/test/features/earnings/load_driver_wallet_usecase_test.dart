import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

void main() {
  late FakeWalletRepository repository;
  late LoadDriverWalletUseCase useCase;

  // 13 Oct 2026 02:10 IST.
  final nowUtc = DateTime.utc(2026, 10, 12, 20, 40);

  setUp(() {
    repository = FakeWalletRepository();
    useCase = LoadDriverWalletUseCase(repository);
  });

  group('LoadDriverWalletUseCase', () {
    test(
      'should return the total and recent credits when the wallet load succeeds',
      () async {
        final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

        expect(result.isRight(), isTrue);
        final snapshot = result.getOrElse(
          (_) => throw StateError('expected snapshot'),
        );
        expect(snapshot.summary.totalEarnedRupees, 48750);
        expect(snapshot.summary.monthEarningsRupees, 4105);
        expect(snapshot.transactions.single.tripCode, 'HD-1024');
        expect(snapshot.transactions.single.amountRupees, 855);
        expect(repository.earningsCalls, 1);
        expect(repository.monthTransactionCalls, 1);
        expect(repository.rangeCalls, 0);
      },
    );

    test(
      'should succeed with a zero total when the driver has no credits',
      () async {
        repository.earningsResult = const Right(zeroSummary);
        repository.monthTransactionsResult = const Right([]);

        final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

        expect(result.isRight(), isTrue);
        final snapshot = result.getOrElse(
          (_) => throw StateError('expected snapshot'),
        );
        expect(snapshot.summary.totalEarnedRupees, 0);
        expect(snapshot.transactions, isEmpty);
      },
    );

    test(
      'should load the card from earnings and month credits without a range',
      () async {
        await useCase(nowUtc: nowUtc, utcOffset: istOffset);

        expect(repository.earningsCalls, 1);
        expect(repository.monthTransactionCalls, 1);
        expect(repository.rangeCalls, 0);
      },
    );

    test(
      'should keep earnings card totals when period is today',
      () async {
        final todayStartUtc = DateTime.utc(2026, 10, 12, 18, 30);
        final tomorrowStartUtc = DateTime.utc(2026, 10, 13, 18, 30);
        final todayOnlyCredit = WalletTransaction(
          tripCode: 'HD-TODAY',
          routeLabel: 'Vyttila → Infopark',
          creditedAtUtc: DateTime.utc(2026, 10, 12, 20),
          amountRupees: 100,
          balanceAfterRupees: 100,
        );

        repository.rangeResultFor = (fromUtc, toUtc) {
          if (fromUtc == todayStartUtc && toUtc == tomorrowStartUtc) {
            return Right([todayOnlyCredit]);
          }
          return const Left(ServerFailure('unexpected window'));
        };

        final result = await useCase(
          nowUtc: nowUtc,
          utcOffset: istOffset,
          period: WalletPeriod.today,
        );

        expect(repository.earningsCalls, 1);
        expect(repository.monthTransactionCalls, 0);
        expect(repository.rangeCalls, 1);
        expect(repository.fromUtc, todayStartUtc);

        final snapshot = result.getOrElse(
          (_) => throw StateError('expected snapshot'),
        );
        expect(snapshot.summary.monthEarningsRupees, 4105);
        expect(snapshot.summary.totalEarnedRupees, 48750);
        expect(snapshot.transactions.single.tripCode, 'HD-TODAY');
      },
    );

    test(
      'should keep earnings card totals when period is a custom range',
      () async {
        final rangeStartUtc = DateTime.utc(2026, 10, 1, 18, 30);
        final rangeEndUtc = DateTime.utc(2026, 10, 5, 18, 30);
        final customCredit = WalletTransaction(
          tripCode: 'HD-CUSTOM',
          routeLabel: 'Fort → Kakkanad',
          creditedAtUtc: DateTime.utc(2026, 10, 3, 12),
          amountRupees: 250,
          balanceAfterRupees: 250,
        );

        repository.rangeResultFor = (fromUtc, toUtc) {
          if (fromUtc == rangeStartUtc && toUtc == rangeEndUtc) {
            return Right([customCredit]);
          }
          return const Left(ServerFailure('unexpected window'));
        };

        final result = await useCase(
          nowUtc: nowUtc,
          utcOffset: istOffset,
          period: WalletPeriod.custom,
          customStartLocalDate: DateTime(2026, 10, 2),
          customEndLocalDate: DateTime(2026, 10, 5),
        );

        expect(repository.earningsCalls, 1);
        expect(repository.monthTransactionCalls, 0);
        expect(repository.rangeCalls, 1);
        expect(repository.fromUtc, rangeStartUtc);
        expect(repository.toUtc, rangeEndUtc);

        final snapshot = result.getOrElse(
          (_) => throw StateError('expected snapshot'),
        );
        expect(snapshot.summary.monthEarningsRupees, 4105);
        expect(snapshot.transactions.single.tripCode, 'HD-CUSTOM');
      },
    );

    test('should soft-fail custom period when the date range is missing', () async {
      final result = await useCase(
        nowUtc: nowUtc,
        utcOffset: istOffset,
        period: WalletPeriod.custom,
      );

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((_) => throw StateError('snapshot'));
      expect(snapshot.summary.totalEarnedRupees, 48750);
      expect(snapshot.transactions, isEmpty);
      expect(snapshot.transactionsError, isNotNull);
      expect(repository.earningsCalls, 1);
      expect(repository.rangeCalls, 0);
    });

    test('should return the failure when earnings load fails', () async {
      repository.earningsResult = const Left(NetworkFailure('offline'));

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<NetworkFailure>(),
      );
      expect(repository.monthTransactionCalls, 0);
    });

    test('should reject a negative total when the payload parsed', () async {
      repository.earningsResult = const Right(
        WalletSummary(
          totalEarnedRupees: -1,
          monthEarningsRupees: 0,
          lastCreditedAtUtc: null,
        ),
      );
      repository.monthTransactionsResult = const Right([]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<ValidationFailure>(),
      );
    });

    test('should keep earnings when a ledger row fails validation', () async {
      repository.monthTransactionsResult = Right([
        WalletTransaction(
          tripCode: '   ',
          routeLabel: 'Marine Drive → Infopark',
          creditedAtUtc: octoberCreditAt,
          amountRupees: 100,
          balanceAfterRupees: 100,
        ),
      ]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((_) => throw StateError('snapshot'));
      expect(snapshot.summary.totalEarnedRupees, 48750);
      expect(snapshot.transactions, isEmpty);
      expect(snapshot.transactionsError, contains('Invalid trip code'));
    });

    test('should accept a salary accrual with an empty trip code', () async {
      repository.monthTransactionsResult = Right([salaryAccrual]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(result.isRight(), isTrue);
      expect(
        result.fold((_) => null, (snapshot) => snapshot.transactions.single.title),
        'November salary',
      );
    });

    test('should accept payout debits and held trip rows', () async {
      repository.earningsResult = Right(salariedSummary);
      repository.monthTransactionsResult = Right([
        payoutDebit,
        heldTripCredit,
        salariedTripCredit,
        salaryAccrual,
      ]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((_) => throw StateError('snapshot'));
      expect(snapshot.summary.isSalaried, isTrue);
      expect(snapshot.transactions, hasLength(4));
      expect(snapshot.transactions[0].isDebit, isTrue);
      expect(snapshot.transactions[1].isHeldTrip, isTrue);
    });

    test('should keep earnings when a payout row lacks a title', () async {
      repository.monthTransactionsResult = Right([
        WalletTransaction(
          entryType: WalletEntryType.payout,
          tripCode: '',
          routeLabel: '',
          title: '   ',
          creditedAtUtc: octoberCreditAt,
          amountRupees: 500,
          balanceAfterRupees: 500,
        ),
      ]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((_) => throw StateError('snapshot'));
      expect(snapshot.transactions, isEmpty);
      expect(snapshot.transactionsError, contains('Invalid ledger title'));
    });

    test('should reject a negative salary total when the payload parsed', () async {
      repository.earningsResult = const Right(
        WalletSummary(
          totalEarnedRupees: 0,
          monthEarningsRupees: 0,
          lastCreditedAtUtc: null,
          monthSalaryRupees: -1,
        ),
      );
      repository.monthTransactionsResult = const Right([]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<ValidationFailure>(),
      );
    });

    test('should keep earnings when a credit amount is negative', () async {
      repository.monthTransactionsResult = Right([
        WalletTransaction(
          tripCode: 'HD-1024',
          routeLabel: 'Marine Drive → Infopark',
          creditedAtUtc: octoberCreditAt,
          amountRupees: -1,
          balanceAfterRupees: 0,
        ),
      ]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((_) => throw StateError('snapshot'));
      expect(snapshot.transactions, isEmpty);
      expect(snapshot.transactionsError, contains('Invalid credit amount'));
    });

    test('should soft-fail when the transactions API returns a server error',
        () async {
      repository.monthTransactionsResult = const Left(
        ServerFailure('Invalid response from server'),
      );

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((_) => throw StateError('snapshot'));
      expect(snapshot.summary.totalEarnedRupees, 48750);
      expect(snapshot.transactions, isEmpty);
      expect(
        snapshot.transactionsError,
        'Invalid response from server',
      );
    });

    test('should accept outsourced trip credits', () async {
      repository.earningsResult = Right(outsourcedSummary);
      repository.monthTransactionsResult = Right([outsourcedTripCredit]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((_) => throw StateError('snapshot'));
      expect(snapshot.summary.driverType?.name, 'outsourced');
      expect(snapshot.transactions.single.tripCode, 'HD-OUT-1');
    });
  });
}
