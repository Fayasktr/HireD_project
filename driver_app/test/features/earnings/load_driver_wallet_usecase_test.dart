import 'package:driver_app/core/error/failures.dart';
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
  // 1 Oct 2026 00:00 IST and 1 Nov 2026 00:00 IST.
  final octoberStartUtc = DateTime.utc(2026, 9, 30, 18, 30);
  final novemberStartUtc = DateTime.utc(2026, 10, 31, 18, 30);

  setUp(() {
    repository = FakeWalletRepository();
    useCase = LoadDriverWalletUseCase(repository);
  });

  group('LoadDriverWalletUseCase', () {
    test(
      'should return the total and recent credits when both reads succeed',
      () async {
        repository.summaryResult = Right(octoberSummary);
        repository.transactionsResult = Right([octoberCredit]);

        final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

        expect(result.isRight(), isTrue);
        final snapshot = result.getOrElse(
          (_) => throw StateError('expected snapshot'),
        );
        expect(snapshot.summary.totalEarnedRupees, 48750);
        expect(snapshot.summary.monthEarningsRupees, 4105);
        expect(snapshot.transactions.single.tripCode, 'HD-1024');
        expect(snapshot.transactions.single.amountRupees, 855);
      },
    );

    test(
      'should succeed with a zero total when the driver has no credits',
      () async {
        repository.summaryResult = const Right(zeroSummary);
        repository.transactionsResult = const Right([]);

        final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

        expect(result.isRight(), isTrue);
        final snapshot = result.getOrElse(
          (_) => throw StateError('expected snapshot'),
        );
        expect(snapshot.summary.totalEarnedRupees, 0);
        expect(snapshot.transactions, isEmpty);
      },
    );

    test('should ask both reads for the current local month', () async {
      repository.summaryResult = Right(octoberSummary);
      repository.transactionsResult = Right([octoberCredit]);

      await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(repository.summaryCalls, 1);
      expect(repository.transactionCalls, 1);
      expect(repository.earningsFromUtc, octoberStartUtc);
      expect(repository.earningsToUtc, novemberStartUtc);
      expect(repository.transactionsFromUtc, octoberStartUtc);
      expect(repository.transactionsToUtc, novemberStartUtc);
    });

    test(
      'should return the earnings failure when the transaction read succeeds',
      () async {
        repository.summaryResult = const Left(NetworkFailure('offline'));
        repository.transactionsResult = Right([octoberCredit]);

        final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<NetworkFailure>(),
        );
      },
    );

    test(
      'should return the transaction failure when the earnings read succeeds',
      () async {
        repository.summaryResult = Right(octoberSummary);
        repository.transactionsResult = const Left(ServerFailure('down'));

        final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<ServerFailure>(),
        );
      },
    );

    test('should reject a negative total when the payload parsed', () async {
      repository.summaryResult = Right(
        WalletSummary(
          totalEarnedRupees: -1,
          monthEarningsRupees: 0,
          lastCreditedAtUtc: null,
        ),
      );
      repository.transactionsResult = const Right([]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<ValidationFailure>(),
      );
    });

    test('should reject a blank trip code when a credit is returned', () async {
      repository.summaryResult = const Right(zeroSummary);
      repository.transactionsResult = Right([
        WalletTransaction(
          tripCode: '   ',
          routeLabel: 'Marine Drive → Infopark',
          creditedAtUtc: octoberCreditAt,
          amountRupees: 100,
          balanceAfterRupees: 100,
        ),
      ]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<ValidationFailure>(),
      );
    });

    test('should reject a negative credit when a transaction parsed', () async {
      repository.summaryResult = const Right(zeroSummary);
      repository.transactionsResult = Right([
        WalletTransaction(
          tripCode: 'HD-1024',
          routeLabel: 'Marine Drive → Infopark',
          creditedAtUtc: octoberCreditAt,
          amountRupees: -1,
          balanceAfterRupees: 0,
        ),
      ]);

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<ValidationFailure>(),
      );
    });
  });
}
