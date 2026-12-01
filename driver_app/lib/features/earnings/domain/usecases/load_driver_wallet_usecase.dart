import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:driver_app/features/earnings/domain/services/wallet_period_window.dart';
import 'package:fpdart/fpdart.dart';

/// Loads wallet totals and recent credits for the signed-in driver.
///
/// The purple card always uses `GET /wallet/earnings`. The selected [period]
/// only chooses which transactions endpoint / range to load.
class LoadDriverWalletUseCase {
  const LoadDriverWalletUseCase(this._repository);

  final WalletRepository _repository;

  Future<Either<Failure, WalletSnapshot>> call({
    required DateTime nowUtc,
    required Duration utcOffset,
    WalletPeriod period = WalletPeriod.thisMonth,
    DateTime? customStartLocalDate,
    DateTime? customEndLocalDate,
  }) async {
    final earningsResult = await _repository.getEarnings();
    return earningsResult.fold(Left.new, (summary) async {
      final validated = _validateSummary(
        WalletSnapshot(summary: summary, transactions: const []),
      );
      return validated.fold(Left.new, (base) async {
        final transactionsResult = await loadTransactions(
          nowUtc: nowUtc,
          utcOffset: utcOffset,
          period: period,
          customStartLocalDate: customStartLocalDate,
          customEndLocalDate: customEndLocalDate,
        );
        // Keep the earnings card on screen if only the ledger fails to parse.
        return transactionsResult.fold(
          (failure) => Right(
            WalletSnapshot(
              summary: base.summary,
              transactions: const [],
              transactionsError: failure.message,
            ),
          ),
          (transactions) => Right(
            WalletSnapshot(summary: base.summary, transactions: transactions),
          ),
        );
      });
    });
  }

  /// Loads only the transaction list for [period]. Used when the filter changes
  /// so the earnings card can stay on screen.
  Future<Either<Failure, List<WalletTransaction>>> loadTransactions({
    required DateTime nowUtc,
    required Duration utcOffset,
    WalletPeriod period = WalletPeriod.thisMonth,
    DateTime? customStartLocalDate,
    DateTime? customEndLocalDate,
  }) async {
    final result = await _fetchTransactions(
      nowUtc: nowUtc,
      utcOffset: utcOffset,
      period: period,
      customStartLocalDate: customStartLocalDate,
      customEndLocalDate: customEndLocalDate,
    );
    return result.fold(Left.new, (transactions) {
      for (final transaction in transactions) {
        final failure = _validateTransaction(transaction);
        if (failure != null) return Left(failure);
      }
      return Right(transactions);
    });
  }

  Future<Either<Failure, List<WalletTransaction>>> _fetchTransactions({
    required DateTime nowUtc,
    required Duration utcOffset,
    required WalletPeriod period,
    required DateTime? customStartLocalDate,
    required DateTime? customEndLocalDate,
  }) async {
    if (period == WalletPeriod.thisMonth) {
      return _repository.getMonthTransactions();
    }

    final windowResult = _periodWindow(
      period: period,
      nowUtc: nowUtc,
      utcOffset: utcOffset,
      customStartLocalDate: customStartLocalDate,
      customEndLocalDate: customEndLocalDate,
    );
    return windowResult.fold(Left.new, (window) {
      return _repository.getTransactionsInRange(
        fromUtc: window.fromUtc,
        toUtc: window.toUtc,
      );
    });
  }

  Either<Failure, WalletPeriodWindow> _periodWindow({
    required WalletPeriod period,
    required DateTime nowUtc,
    required Duration utcOffset,
    required DateTime? customStartLocalDate,
    required DateTime? customEndLocalDate,
  }) {
    if (period != WalletPeriod.custom) {
      return Right(
        WalletPeriodWindow.forPeriod(
          period: period,
          nowUtc: nowUtc,
          utcOffset: utcOffset,
        ),
      );
    }

    if (customStartLocalDate == null || customEndLocalDate == null) {
      return const Left(ValidationFailure('Choose a custom date range'));
    }

    final start = DateTime.utc(
      customStartLocalDate.year,
      customStartLocalDate.month,
      customStartLocalDate.day,
    );
    final end = DateTime.utc(
      customEndLocalDate.year,
      customEndLocalDate.month,
      customEndLocalDate.day,
    );
    if (end.isBefore(start)) {
      return const Left(ValidationFailure('Invalid date range'));
    }

    return Right(
      WalletPeriodWindow.forCustomRange(
        startLocalDate: start,
        endLocalDate: end,
        utcOffset: utcOffset,
      ),
    );
  }

  Either<Failure, WalletSnapshot> _validateSummary(WalletSnapshot snapshot) {
    final summary = snapshot.summary;
    if (summary.totalEarnedRupees < 0 ||
        summary.monthEarningsRupees < 0 ||
        summary.monthSalaryRupees < 0 ||
        summary.monthTotalCompensationRupees < 0) {
      return const Left(ValidationFailure('Invalid wallet totals'));
    }
    return Right(snapshot);
  }

  ValidationFailure? _validateTransaction(WalletTransaction transaction) {
    if (transaction.entryType.requiresTripIdentity &&
        transaction.tripCode.trim().isEmpty) {
      return const ValidationFailure('Invalid trip code');
    }
    if (!transaction.entryType.requiresTripIdentity &&
        (transaction.title == null || transaction.title!.trim().isEmpty)) {
      return const ValidationFailure('Invalid ledger title');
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
