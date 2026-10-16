import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_remote_datasource.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_session_reader.dart';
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

const zeroSnapshot = WalletSnapshot(
  summary: zeroSummary,
  transactions: [],
);

class FakeWalletRepository implements WalletRepository {
  Either<Failure, WalletSnapshot> result = const Right(
    WalletSnapshot(summary: zeroSummary, transactions: []),
  );

  int walletCalls = 0;
  DateTime? fromUtc;
  DateTime? toUtc;
  Future<void> Function()? gate;

  @override
  Future<Either<Failure, WalletSnapshot>> getWallet({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    walletCalls++;
    this.fromUtc = fromUtc;
    this.toUtc = toUtc;
    await gate?.call();
    return result;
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
  FakeWalletRemote({this.response});

  WalletTransactionsResponseModel? response;
  Object? error;
  final tokens = <String>[];
  int calls = 0;
  DateTime? fromUtc;
  DateTime? toUtc;

  @override
  Future<WalletTransactionsResponseModel> getTransactions({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    calls++;
    tokens.add(accessToken);
    this.fromUtc = fromUtc;
    this.toUtc = toUtc;
    final thrown = error;
    if (thrown != null) throw thrown;
    return response!;
  }
}
