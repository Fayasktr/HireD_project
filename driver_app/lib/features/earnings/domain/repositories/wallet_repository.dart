import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:fpdart/fpdart.dart';

/// Wallet reads for the signed-in driver. Callers do not pass a driver id.
abstract class WalletRepository {
  /// Lifetime + current IST-month summary for the purple card.
  Future<Either<Failure, WalletSummary>> getEarnings();

  /// Credits in the server's current IST calendar month.
  Future<Either<Failure, List<WalletTransaction>>> getMonthTransactions();

  /// Credits in `[fromUtc, toUtc)` for period filters and custom ranges.
  Future<Either<Failure, List<WalletTransaction>>> getTransactionsInRange({
    required DateTime fromUtc,
    required DateTime toUtc,
  });
}
