import 'package:driver_app/features/earnings/data/models/wallet_summary_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transaction_model.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';

/// Parses `GET /driver/wallet/transactions` success payloads.
class WalletTransactionsResponseModel {
  const WalletTransactionsResponseModel(this.snapshot);

  final WalletSnapshot snapshot;

  factory WalletTransactionsResponseModel.fromJson(Map<String, dynamic> json) {
    final summary = WalletSummaryModel.fromJson(json).summary;

    final data = json['data'];
    if (data is! Map<String, dynamic>) {
      throw const FormatException('Invalid data');
    }

    final rawTransactions = data['transactions'];
    if (rawTransactions is! List) {
      throw const FormatException('Invalid transactions');
    }

    final transactions = <WalletTransactionModel>[];
    for (final item in rawTransactions) {
      if (item is! Map<String, dynamic>) {
        throw const FormatException('Invalid transaction item');
      }
      transactions.add(WalletTransactionModel.fromJson(item));
    }

    return WalletTransactionsResponseModel(
      WalletSnapshot(
        summary: summary,
        transactions: [for (final model in transactions) model.transaction],
      ),
    );
  }
}
