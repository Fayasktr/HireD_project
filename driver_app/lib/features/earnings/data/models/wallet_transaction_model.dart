import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_ledger_direction.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_trip_payout.dart';

class WalletTransactionModel {
  const WalletTransactionModel(this.transaction);

  final WalletTransaction transaction;

  factory WalletTransactionModel.fromJson(Map<String, dynamic> json) {
    var entryType = WalletEntryType.parse(json['entryType']);
    final direction = WalletLedgerDirection.parse(json['direction']);
    var tripCode = _optionalString(json['tripCode'])?.trim() ?? '';
    var route = _optionalString(json['route'])?.trim() ?? '';
    var title = _optionalString(json['title'])?.trim();

    // Wider windows (esp. All time) can include legacy / admin rows whose
    // entryType does not match trip identity. Reclassify instead of failing
    // the entire ledger parse.
    if (entryType.requiresTripIdentity && tripCode.isEmpty) {
      entryType = direction.isDebit
          ? WalletEntryType.deduction
          : WalletEntryType.adjustment;
    }

    if (entryType.requiresTripIdentity && route.isEmpty) {
      route = tripCode;
    }

    if (!entryType.requiresTripIdentity &&
        (title == null || title.isEmpty)) {
      title = _defaultTitle(entryType);
    }

    final creditedAtRaw = json['creditedAt'];
    if (creditedAtRaw is! String || creditedAtRaw.isEmpty) {
      throw const FormatException('Invalid creditedAt');
    }
    final creditedAt = DateTime.tryParse(creditedAtRaw);
    if (creditedAt == null) {
      throw const FormatException('Invalid creditedAt');
    }

    final affectsRaw = json['affectsWalletBalance'];
    if (affectsRaw != null && affectsRaw is! bool) {
      throw const FormatException('Invalid affectsWalletBalance');
    }
    final affectsWalletBalance =
        affectsRaw as bool? ?? !entryType.isSalary;

    final idRaw = json['id'];
    final id = switch (idRaw) {
      null => null,
      String value => value,
      num value => value.toString(),
      _ => throw const FormatException('Invalid id'),
    };

    return WalletTransactionModel(
      WalletTransaction(
        id: id,
        entryType: entryType,
        direction: direction,
        tripCode: tripCode,
        routeLabel: route,
        title: title,
        creditedAtUtc: creditedAt.toUtc(),
        amountRupees: _requireInt(json['amount'], 'amount'),
        balanceAfterRupees: _requireInt(json['balanceAfter'], 'balanceAfter'),
        affectsWalletBalance: affectsWalletBalance,
        payout: _optionalPayout(json['payout']),
      ),
    );
  }
}

String _defaultTitle(WalletEntryType entryType) {
  return switch (entryType) {
    WalletEntryType.salaryAccrual => 'Salary',
    WalletEntryType.payout => 'Payout',
    WalletEntryType.adjustment => 'Adjustment',
    WalletEntryType.deduction => 'Deduction',
    WalletEntryType.tripEarning => 'Trip earning',
  };
}

WalletTripPayout? _optionalPayout(Object? raw) {
  if (raw == null) return null;
  if (raw is! Map) {
    throw const FormatException('Invalid payout');
  }
  final map = Map<String, dynamic>.from(raw);

  final percentRaw = map['applicablePercent'];
  final percent = switch (percentRaw) {
    null => null,
    num value => value.toDouble(),
    String value => double.tryParse(value.trim()) ??
        (throw const FormatException('Invalid applicablePercent')),
    _ => throw const FormatException('Invalid applicablePercent'),
  };

  final afterEight = map['isAfterEightPm'];
  if (afterEight != null && afterEight is! bool) {
    throw const FormatException('Invalid isAfterEightPm');
  }

  final hold = map['holdStatus'];
  if (hold != null && hold is! String) {
    throw const FormatException('Invalid holdStatus');
  }

  return WalletTripPayout(
    chartAmountRupees: _optionalInt(map['chartAmount']),
    applicablePercent: percent,
    creditedAmountRupees: _requireInt(map['creditedAmount'], 'creditedAmount'),
    outsourcedShareRupees: _optionalInt(map['outsourcedShare']),
    isAfterEightPm: afterEight as bool? ?? false,
    holdStatus: hold as String?,
  );
}

String? _optionalString(Object? value) {
  if (value == null) return null;
  if (value is String) return value;
  if (value is num) return value.toString();
  throw const FormatException('Invalid string field');
}

/// Accepts JSON numbers and DECIMAL-as-string (Prisma / Postgres).
int _requireInt(Object? value, String field) {
  final parsed = _asNum(value);
  if (parsed != null) return parsed.round();
  throw FormatException('Invalid $field');
}

int? _optionalInt(Object? value) {
  if (value == null) return null;
  final parsed = _asNum(value);
  if (parsed != null) return parsed.round();
  throw const FormatException('Invalid optional int');
}

num? _asNum(Object? value) {
  if (value is num) return value;
  if (value is String) return num.tryParse(value.trim());
  return null;
}
