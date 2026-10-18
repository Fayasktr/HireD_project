import 'package:driver_app/features/earnings/data/models/wallet_summary_model.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';

/// Parses `GET /driver/wallet/earnings` success payloads.
class WalletEarningsResponseModel {
  const WalletEarningsResponseModel(this.summary);

  final WalletSummary summary;

  factory WalletEarningsResponseModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    if (data is! Map<String, dynamic>) {
      throw const FormatException('Invalid data');
    }
    return WalletEarningsResponseModel(
      WalletSummaryModel.fromJson(data).summary,
    );
  }
}
