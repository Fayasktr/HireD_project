import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_remote_datasource.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_session_reader.dart';
import 'package:driver_app/features/earnings/data/models/wallet_earnings_response_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transactions_response_model.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:fpdart/fpdart.dart';

const istOffset = Duration(hours: 5, minutes: 30);

const zeroSummary = WalletSummary(
  totalEarnedRupees: 0,
  monthEarningsRupees: 0,
  lastCreditedAtUtc: null,
);

final octoberCreditAt = DateTime.utc(2026, 10, 13, 5, 56);

final octoberSummary = WalletSummary(
  totalEarnedRupees: 48750,
  monthEarningsRupees: 4105,
  lastCreditedAtUtc: octoberCreditAt,
);

final octoberCredit = WalletTransaction(
  tripCode: 'HD-1024',
  routeLabel: 'Marine Drive → Infopark',
  creditedAtUtc: octoberCreditAt,
  amountRupees: 855,
  balanceAfterRupees: 4105,
);

final octoberSnapshot = WalletSnapshot(
  summary: octoberSummary,
  transactions: [octoberCredit],
);

final emptyOctoberSnapshot = WalletSnapshot(
  summary: octoberSummary,
  transactions: const [],
);

const zeroSnapshot = WalletSnapshot(summary: zeroSummary, transactions: []);

class FakeWalletRepository implements WalletRepository {
  Either<Failure, WalletSummary> earningsResult = Right(octoberSummary);
  Either<Failure, List<WalletTransaction>> monthTransactionsResult = Right([
    octoberCredit,
  ]);
  Either<Failure, List<WalletTransaction>> rangeTransactionsResult =
      const Right([]);

  /// Optional per-range override. Falls back to [rangeTransactionsResult].
  Either<Failure, List<WalletTransaction>> Function(
    DateTime fromUtc,
    DateTime toUtc,
  )?
  rangeResultFor;

  int earningsCalls = 0;
  int monthTransactionCalls = 0;
  int rangeCalls = 0;
  DateTime? fromUtc;
  DateTime? toUtc;
  final rangeCallWindows = <({DateTime fromUtc, DateTime toUtc})>[];
  Future<void> Function()? gate;

  int get totalCalls =>
      earningsCalls + monthTransactionCalls + rangeCalls;

  @override
  Future<Either<Failure, WalletSummary>> getEarnings() async {
    earningsCalls++;
    await gate?.call();
    return earningsResult;
  }

  @override
  Future<Either<Failure, List<WalletTransaction>>> getMonthTransactions() async {
    monthTransactionCalls++;
    await gate?.call();
    return monthTransactionsResult;
  }

  @override
  Future<Either<Failure, List<WalletTransaction>>> getTransactionsInRange({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    rangeCalls++;
    this.fromUtc = fromUtc;
    this.toUtc = toUtc;
    rangeCallWindows.add((fromUtc: fromUtc, toUtc: toUtc));
    await gate?.call();
    final override = rangeResultFor;
    if (override != null) return override(fromUtc, toUtc);
    return rangeTransactionsResult;
  }
}

class FakeWalletSession implements WalletSessionReader {
  FakeWalletSession(this.token);

  String? token;
  int reads = 0;

  @override
  Future<String?> readAccessToken() async {
    reads++;
    return token;
  }
}

class FakeWalletRemote implements WalletRemoteDataSource {
  FakeWalletRemote({
    this.earningsResponse,
    this.monthTransactionsResponse,
    this.rangeTransactionsResponse,
  });

  WalletEarningsResponseModel? earningsResponse;
  WalletTransactionsResponseModel? monthTransactionsResponse;
  WalletTransactionsResponseModel? rangeTransactionsResponse;
  Object? error;
  final tokens = <String>[];
  int earningsCalls = 0;
  int monthTransactionCalls = 0;
  int rangeCalls = 0;
  DateTime? fromUtc;
  DateTime? toUtc;

  @override
  Future<WalletEarningsResponseModel> getEarnings({
    required String accessToken,
  }) async {
    earningsCalls++;
    tokens.add(accessToken);
    final thrown = error;
    if (thrown != null) throw thrown;
    return earningsResponse!;
  }

  @override
  Future<WalletTransactionsResponseModel> getMonthTransactions({
    required String accessToken,
  }) async {
    monthTransactionCalls++;
    tokens.add(accessToken);
    final thrown = error;
    if (thrown != null) throw thrown;
    return monthTransactionsResponse!;
  }

  @override
  Future<WalletTransactionsResponseModel> getTransactionsInRange({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    rangeCalls++;
    tokens.add(accessToken);
    this.fromUtc = fromUtc;
    this.toUtc = toUtc;
    final thrown = error;
    if (thrown != null) throw thrown;
    return rangeTransactionsResponse!;
  }
}
