import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';

class WalletTransactionModel {
  const WalletTransactionModel(this.transaction);

  final WalletTransaction transaction;

  factory WalletTransactionModel.fromJson(Map<String, dynamic> json) {
    final tripCode = json['tripCode'];
    if (tripCode is! String) {
      throw const FormatException('Invalid tripCode');
    }

    final route = json['route'];
    if (route is! String) {
      throw const FormatException('Invalid route');
    }

    final creditedAtRaw = json['creditedAt'];
    if (creditedAtRaw is! String || creditedAtRaw.isEmpty) {
      throw const FormatException('Invalid creditedAt');
    }
    final creditedAt = DateTime.tryParse(creditedAtRaw);
    if (creditedAt == null) {
      throw const FormatException('Invalid creditedAt');
    }

    return WalletTransactionModel(
      WalletTransaction(
        tripCode: tripCode,
        routeLabel: route,
        creditedAtUtc: creditedAt.toUtc(),
        amountRupees: _requireInt(json['amount'], 'amount'),
        balanceAfterRupees: _requireInt(json['balanceAfter'], 'balanceAfter'),
      ),
    );
  }
}

int _requireInt(Object? value, String field) {
  if (value is int) return value;
  if (value is num && value == value.roundToDouble()) return value.toInt();
  throw FormatException('Invalid $field');
}
