import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_ledger_direction.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_trip_payout.dart';

/// One wallet ledger line (trip credit, salary accrual, payout, etc.).
class WalletTransaction {
  const WalletTransaction({
    required this.tripCode,
    required this.routeLabel,
    required this.creditedAtUtc,
    required this.amountRupees,
    required this.balanceAfterRupees,
    this.id,
    this.entryType = WalletEntryType.tripEarning,
    this.direction = WalletLedgerDirection.credit,
    this.title,
    this.affectsWalletBalance = true,
    this.payout,
  });

  final String? id;
  final WalletEntryType entryType;
  final WalletLedgerDirection direction;

  /// Empty for non-trip rows (salary, payout, adjustment).
  final String tripCode;
  final String routeLabel;
  final String? title;
  final DateTime creditedAtUtc;

  /// Always non-negative; use [direction] for sign.
  final int amountRupees;
  final int balanceAfterRupees;
  final bool affectsWalletBalance;
  final WalletTripPayout? payout;

  bool get isSalaryLine => entryType.isSalary;
  bool get isDebit => direction.isDebit;
  bool get isHeldTrip =>
      entryType == WalletEntryType.tripEarning && (payout?.isHeld ?? false);

  /// Rejected hold, or a non-balance trip line that is not merely pending review.
  bool get isNotCredited =>
      entryType == WalletEntryType.tripEarning &&
      !affectsWalletBalance &&
      (payout?.isRejected ?? false);
}
