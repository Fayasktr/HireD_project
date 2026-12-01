import 'package:driver_app/features/earnings/data/models/wallet_summary_model.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';

/// Parses `GET /driver/wallet/earnings` success payloads.
class WalletEarningsResponseModel {
  const WalletEarningsResponseModel(this.summary);

  final WalletSummary summary;

  factory WalletEarningsResponseModel.fromJson(Map<String, dynamic> json) {
    final dataRaw = json['data'];
    if (dataRaw is! Map) {
      throw const FormatException('Invalid data');
    }
    // Use Map.from — nested jsonDecode maps are not always Map<String, dynamic>.
    return WalletEarningsResponseModel(
      WalletSummaryModel.fromJson(Map<String, dynamic>.from(dataRaw)).summary,
    );
  }
}
