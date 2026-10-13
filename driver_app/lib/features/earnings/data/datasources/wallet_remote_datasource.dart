import 'package:driver_app/features/earnings/data/models/wallet_summary_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transaction_model.dart';

abstract class WalletRemoteDataSource {
  Future<WalletSummaryModel> getEarnings({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  });

  Future<List<WalletTransactionModel>> getRecentTransactions({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  });
}

class WalletRemoteDataSourceImpl implements WalletRemoteDataSource {
  @override
  Future<WalletSummaryModel> getEarnings({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) {
    throw UnimplementedError();
  }

  @override
  Future<List<WalletTransactionModel>> getRecentTransactions({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) {
    throw UnimplementedError();
  }
}
