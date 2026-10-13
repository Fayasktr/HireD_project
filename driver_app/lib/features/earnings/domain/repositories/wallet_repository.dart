import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:fpdart/fpdart.dart';

/// Wallet reads for the signed-in driver. Callers do not pass a driver id.
abstract class WalletRepository {
  Future<Either<Failure, WalletSummary>> getEarnings({
    required DateTime fromUtc,
    required DateTime toUtc,
  });

  Future<Either<Failure, List<WalletTransaction>>> getRecentTransactions({
    required DateTime fromUtc,
    required DateTime toUtc,
  });
}
