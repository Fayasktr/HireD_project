import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_remote_datasource.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_session_reader.dart';
import 'package:driver_app/features/earnings/data/models/wallet_summary_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transaction_model.dart';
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

class FakeWalletRepository implements WalletRepository {
  Either<Failure, WalletSummary> summaryResult = const Right(zeroSummary);
  Either<Failure, List<WalletTransaction>> transactionsResult = const Right([]);

  int summaryCalls = 0;
  int transactionCalls = 0;
  DateTime? earningsFromUtc;
  DateTime? earningsToUtc;
  DateTime? transactionsFromUtc;
  DateTime? transactionsToUtc;
  Future<void> Function()? gate;

  @override
  Future<Either<Failure, WalletSummary>> getEarnings({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    summaryCalls++;
    earningsFromUtc = fromUtc;
    earningsToUtc = toUtc;
    await gate?.call();
    return summaryResult;
  }

  @override
  Future<Either<Failure, List<WalletTransaction>>> getRecentTransactions({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    transactionCalls++;
    transactionsFromUtc = fromUtc;
    transactionsToUtc = toUtc;
    await gate?.call();
    return transactionsResult;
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
  FakeWalletRemote({this.summary, this.transactions = const []});

  WalletSummaryModel? summary;
  List<WalletTransactionModel> transactions;
  Object? earningsError;
  Object? transactionsError;
  final tokens = <String>[];
  int earningsCalls = 0;
  int transactionCalls = 0;

  @override
  Future<WalletSummaryModel> getEarnings({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    earningsCalls++;
    tokens.add(accessToken);
    final error = earningsError;
    if (error != null) throw error;
    return summary!;
  }

  @override
  Future<List<WalletTransactionModel>> getRecentTransactions({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    transactionCalls++;
    tokens.add(accessToken);
    final error = transactionsError;
    if (error != null) throw error;
    return transactions;
  }
}
