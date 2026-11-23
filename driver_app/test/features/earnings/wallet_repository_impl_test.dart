import 'dart:async';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/models/wallet_earnings_response_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transactions_response_model.dart';
import 'package:driver_app/features/earnings/data/repositories/wallet_repository_impl.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

void main() {
  late FakeWalletSession session;
  late FakeWalletRemote remote;
  late WalletRepositoryImpl repository;

  final fromUtc = DateTime.utc(2026, 9, 30, 18, 30);
  final toUtc = DateTime.utc(2026, 10, 31, 18, 30);

  setUp(() {
    session = FakeWalletSession('token-1');
    remote = FakeWalletRemote(
      earningsResponse: WalletEarningsResponseModel(octoberSummary),
      monthTransactionsResponse: WalletTransactionsResponseModel([
        octoberCredit,
      ]),
      rangeTransactionsResponse: WalletTransactionsResponseModel([
        octoberCredit,
      ]),
    );
    repository = WalletRepositoryImpl(remote: remote, session: session);
  });

  group('WalletRepositoryImpl', () {
    test('should return earnings when the driver has a session', () async {
      final result = await repository.getEarnings();

      final loaded = result.getOrElse((_) => throw StateError('earnings'));
      expect(loaded.totalEarnedRupees, 48750);
      expect(loaded.monthEarningsRupees, 4105);
      expect(loaded.lastCreditedAtUtc, octoberCreditAt);
      expect(loaded.driverType?.name, 'commission');
      expect(remote.tokens, ['token-1']);
      expect(remote.earningsCalls, 1);
    });

    test('should return Phase 2 salaried earnings when remote succeeds', () async {
      remote.earningsResponse = WalletEarningsResponseModel(salariedSummary);

      final result = await repository.getEarnings();

      final loaded = result.getOrElse((_) => throw StateError('earnings'));
      expect(loaded.isSalaried, isTrue);
      expect(loaded.monthSalaryRupees, 25000);
      expect(loaded.monthTotalCompensationRupees, 29625);
    });

    test('should return Phase 2 mixed ledger rows when remote succeeds', () async {
      remote.monthTransactionsResponse = WalletTransactionsResponseModel([
        payoutDebit,
        heldTripCredit,
        salaryAccrual,
      ]);

      final result = await repository.getMonthTransactions();

      final loaded = result.getOrElse((_) => throw StateError('transactions'));
      expect(loaded, hasLength(3));
      expect(loaded[0].isDebit, isTrue);
      expect(loaded[1].isHeldTrip, isTrue);
      expect(loaded[2].isSalaryLine, isTrue);
    });

    test('should return month transactions when the driver has a session', () async {
      final result = await repository.getMonthTransactions();

      final loaded = result.getOrElse((_) => throw StateError('transactions'));
      expect(loaded.single.tripCode, 'HD-1024');
      expect(loaded.single.amountRupees, 855);
      expect(remote.monthTransactionCalls, 1);
    });

    test('should return ranged transactions when the driver has a session', () async {
      final result = await repository.getTransactionsInRange(
        fromUtc: fromUtc,
        toUtc: toUtc,
      );

      final loaded = result.getOrElse((_) => throw StateError('range'));
      expect(loaded.single.tripCode, 'HD-1024');
      expect(remote.fromUtc, fromUtc);
      expect(remote.toUtc, toUtc);
      expect(remote.rangeCalls, 1);
    });

    test(
      'should return an empty credit list when the month has no transactions',
      () async {
        remote.monthTransactionsResponse = const WalletTransactionsResponseModel(
          [],
        );

        final result = await repository.getMonthTransactions();

        expect(result.getOrElse((_) => throw StateError('wallet')), isEmpty);
      },
    );

    test(
      'should return unauthorized and skip the network when the token is missing',
      () async {
        session.token = null;

        final result = await repository.getEarnings();

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<UnauthorizedFailure>(),
        );
        expect(remote.earningsCalls, 0);
      },
    );

    test(
      'should return unauthorized and skip the network when the token is blank',
      () async {
        session.token = '   ';

        final result = await repository.getMonthTransactions();

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<UnauthorizedFailure>(),
        );
        expect(remote.monthTransactionCalls, 0);
      },
    );

    test('should return a network failure when the connection fails', () async {
      remote.error = const NetworkException('offline');

      final result = await repository.getEarnings();

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<NetworkFailure>(),
      );
    });

    test(
      'should return a network failure when the request times out',
      () async {
        remote.error = TimeoutException('timed out');

        final result = await repository.getTransactionsInRange(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<NetworkFailure>(),
        );
      },
    );

    test(
      'should return a server failure when the API returns an error',
      () async {
        remote.error = const ServerException('down');

        final result = await repository.getEarnings();

        expect(result.fold((failure) => failure.message, (_) => null), 'down');
        expect(
          result.fold((failure) => failure, (_) => null),
          isA<ServerFailure>(),
        );
      },
    );

    test(
      'should return unauthorized when the API rejects the session',
      () async {
        remote.error = const UnauthorizedException('expired');

        final result = await repository.getMonthTransactions();

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<UnauthorizedFailure>(),
        );
      },
    );

    test(
      'should return a server failure when the payload is malformed',
      () async {
        remote.error = const FormatException('bad json');

        final result = await repository.getEarnings();

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<ServerFailure>(),
        );
      },
    );
  });
}
