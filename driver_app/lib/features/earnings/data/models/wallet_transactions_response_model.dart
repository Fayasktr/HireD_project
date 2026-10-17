import 'package:driver_app/features/earnings/data/models/wallet_transaction_model.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';

/// Parses transaction lists from wallet transaction endpoints.
///
/// Root-level totals on those payloads are ignored — the card uses
/// `GET /driver/wallet/earnings` instead.
class WalletTransactionsResponseModel {
  const WalletTransactionsResponseModel(this.transactions);

  final List<WalletTransaction> transactions;

  factory WalletTransactionsResponseModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    if (data is! Map<String, dynamic>) {
      throw const FormatException('Invalid data');
    }

    final rawTransactions = data['transactions'];
    if (rawTransactions is! List) {
      throw const FormatException('Invalid transactions');
    }

    final transactions = <WalletTransaction>[];
    for (final item in rawTransactions) {
      if (item is! Map<String, dynamic>) {
        throw const FormatException('Invalid transaction item');
      }
      transactions.add(WalletTransactionModel.fromJson(item).transaction);
    }

    return WalletTransactionsResponseModel(transactions);
  }
}
