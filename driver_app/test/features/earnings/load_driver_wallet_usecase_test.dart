import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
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
      'should return the total and recent credits when the wallet load succeeds',
      () async {
        repository.result = Right(octoberSnapshot);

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
        repository.result = const Right(zeroSnapshot);

        final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

        expect(result.isRight(), isTrue);
        final snapshot = result.getOrElse(
          (_) => throw StateError('expected snapshot'),
        );
        expect(snapshot.summary.totalEarnedRupees, 0);
        expect(snapshot.transactions, isEmpty);
      },
    );

    test('should ask the wallet read for the current local month', () async {
      repository.result = Right(octoberSnapshot);

      await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(repository.walletCalls, 1);
      expect(repository.fromUtc, octoberStartUtc);
      expect(repository.toUtc, novemberStartUtc);
    });

    test('should ask the wallet read for today when period is today', () async {
      repository.result = Right(octoberSnapshot);

      await useCase(
        nowUtc: nowUtc,
        utcOffset: istOffset,
        period: WalletPeriod.today,
      );

      expect(repository.fromUtc, DateTime.utc(2026, 10, 12, 18, 30));
      expect(repository.toUtc, DateTime.utc(2026, 10, 13, 18, 30));
    });

    test('should return the failure when the wallet read fails', () async {
      repository.result = const Left(NetworkFailure('offline'));

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<NetworkFailure>(),
      );
    });

    test('should reject a negative total when the payload parsed', () async {
      repository.result = Right(
        WalletSnapshot(
          summary: const WalletSummary(
            totalEarnedRupees: -1,
            monthEarningsRupees: 0,
            lastCreditedAtUtc: null,
          ),
          transactions: const [],
        ),
      );

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<ValidationFailure>(),
      );
    });

    test('should reject a blank trip code when a credit is returned', () async {
      repository.result = Right(
        WalletSnapshot(
          summary: zeroSummary,
          transactions: [
            WalletTransaction(
              tripCode: '   ',
              routeLabel: 'Marine Drive → Infopark',
              creditedAtUtc: octoberCreditAt,
              amountRupees: 100,
              balanceAfterRupees: 100,
            ),
          ],
        ),
      );

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<ValidationFailure>(),
      );
    });

    test('should reject a negative credit when a transaction parsed', () async {
      repository.result = Right(
        WalletSnapshot(
          summary: zeroSummary,
          transactions: [
            WalletTransaction(
              tripCode: 'HD-1024',
              routeLabel: 'Marine Drive → Infopark',
              creditedAtUtc: octoberCreditAt,
              amountRupees: -1,
              balanceAfterRupees: 0,
            ),
          ],
        ),
      );

      final result = await useCase(nowUtc: nowUtc, utcOffset: istOffset);

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<ValidationFailure>(),
      );
    });
  });
}
