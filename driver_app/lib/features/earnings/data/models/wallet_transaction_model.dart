import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';

class WalletTransactionModel {
  const WalletTransactionModel(this.transaction);

  final WalletTransaction transaction;

  factory WalletTransactionModel.fromJson(Map<String, dynamic> json) {
    throw UnimplementedError();
  }
}
