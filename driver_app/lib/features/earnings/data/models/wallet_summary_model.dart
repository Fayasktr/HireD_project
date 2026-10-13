import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';

class WalletSummaryModel {
  const WalletSummaryModel(this.summary);

  final WalletSummary summary;

  factory WalletSummaryModel.fromJson(Map<String, dynamic> json) {
    throw UnimplementedError();
  }
}
