import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:driver_app/features/earnings/domain/services/wallet_month_window.dart';
import 'package:fpdart/fpdart.dart';

/// Loads this month's totals and recent credits for the signed-in driver.
class LoadDriverWalletUseCase {
  const LoadDriverWalletUseCase(this._repository);

  final WalletRepository _repository;

  Future<Either<Failure, WalletSnapshot>> call({
    required DateTime nowUtc,
    required Duration utcOffset,
  }) async {
    final window = WalletMonthWindow.forInstant(
      nowUtc: nowUtc,
      utcOffset: utcOffset,
    );

    final result = await _repository.getWallet(
      fromUtc: window.fromUtc,
      toUtc: window.toUtc,
    );

    return result.flatMap(_validate);
  }

  Either<Failure, WalletSnapshot> _validate(WalletSnapshot snapshot) {
    final summary = snapshot.summary;
    if (summary.totalEarnedRupees < 0 || summary.monthEarningsRupees < 0) {
      return const Left(ValidationFailure('Invalid wallet totals'));
    }

    for (final transaction in snapshot.transactions) {
      final failure = _validateTransaction(transaction);
      if (failure != null) return Left(failure);
    }

    return Right(snapshot);
  }

  ValidationFailure? _validateTransaction(WalletTransaction transaction) {
    if (transaction.tripCode.trim().isEmpty) {
      return const ValidationFailure('Invalid trip code');
    }
    if (transaction.amountRupees < 0) {
      return const ValidationFailure('Invalid credit amount');
    }
    if (transaction.balanceAfterRupees < 0) {
      return const ValidationFailure('Invalid balance');
    }
    return null;
  }
}
