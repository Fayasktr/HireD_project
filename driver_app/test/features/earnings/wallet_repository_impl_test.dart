import 'dart:async';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/models/wallet_summary_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transaction_model.dart';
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
      summary: WalletSummaryModel(octoberSummary),
      transactions: [WalletTransactionModel(octoberCredit)],
    );
    repository = WalletRepositoryImpl(remote: remote, session: session);
  });

  group('WalletRepositoryImpl', () {
    test(
      'should return the earnings and credits when the driver has a session',
      () async {
        final summary = await repository.getEarnings(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );
        final transactions = await repository.getRecentTransactions(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );

        final loaded = summary.getOrElse((_) => throw StateError('summary'));
        final credits = transactions.getOrElse(
          (_) => throw StateError('transactions'),
        );
        expect(loaded.totalEarnedRupees, 48750);
        expect(loaded.monthEarningsRupees, 4105);
        expect(loaded.lastCreditedAtUtc, octoberCreditAt);
        expect(credits.single.tripCode, 'HD-1024');
        expect(credits.single.amountRupees, 855);
        expect(remote.tokens, ['token-1', 'token-1']);
      },
    );

    test(
      'should return an empty credit list when the month has no transactions',
      () async {
        remote.transactions = const [];

        final result = await repository.getRecentTransactions(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );

        expect(
          result.getOrElse((_) => throw StateError('transactions')),
          isEmpty,
        );
      },
    );

    test(
      'should return unauthorized and skip the network when the token is missing',
      () async {
        session.token = null;

        final result = await repository.getEarnings(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );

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

        final result = await repository.getEarnings(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<UnauthorizedFailure>(),
        );
        expect(remote.earningsCalls, 0);
      },
    );

    test('should return a network failure when the connection fails', () async {
      remote.earningsError = const NetworkException('offline');

      final result = await repository.getEarnings(
        fromUtc: fromUtc,
        toUtc: toUtc,
      );

      expect(
        result.fold((failure) => failure, (_) => null),
        isA<NetworkFailure>(),
      );
    });

    test(
      'should return a network failure when the request times out',
      () async {
        remote.transactionsError = TimeoutException('timed out');

        final result = await repository.getRecentTransactions(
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
        remote.earningsError = const ServerException('down');

        final result = await repository.getEarnings(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );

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
        remote.earningsError = const UnauthorizedException('expired');

        final result = await repository.getEarnings(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<UnauthorizedFailure>(),
        );
      },
    );

    test(
      'should return a server failure when the payload is malformed',
      () async {
        remote.earningsError = const FormatException('bad json');

        final result = await repository.getEarnings(
          fromUtc: fromUtc,
          toUtc: toUtc,
        );

        expect(
          result.fold((failure) => failure, (_) => null),
          isA<ServerFailure>(),
        );
      },
    );
  });
}
