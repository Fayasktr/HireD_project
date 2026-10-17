import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';

class WalletSummaryModel {
  const WalletSummaryModel(this.summary);

  final WalletSummary summary;

  factory WalletSummaryModel.fromJson(Map<String, dynamic> json) {
    return WalletSummaryModel(
      WalletSummary(
        totalEarnedRupees: _requireInt(json['totalEarned'], 'totalEarned'),
        monthEarningsRupees: _requireInt(
          json['monthEarnings'],
          'monthEarnings',
        ),
        lastCreditedAtUtc: _optionalDate(json['lastCreditedAt']),
      ),
    );
  }
}

DateTime? _optionalDate(Object? value) {
  if (value == null) return null;
  if (value is! String || value.isEmpty) {
    throw const FormatException('Invalid lastCreditedAt');
  }
  final parsed = DateTime.tryParse(value);
  if (parsed == null) {
    throw const FormatException('Invalid lastCreditedAt');
  }
  return parsed.toUtc();
}

int _requireInt(Object? value, String field) {
  if (value is int) return value;
  if (value is num && value == value.roundToDouble()) return value.toInt();
  throw FormatException('Invalid $field');
}
