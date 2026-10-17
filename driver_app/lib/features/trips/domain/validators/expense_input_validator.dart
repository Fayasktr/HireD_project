import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:fpdart/fpdart.dart';

/// Validates expense type and amount (rule 11).
class ExpenseInputValidator {
  const ExpenseInputValidator();

  Either<Failure, Unit> validate({
    required ExpenseType? type,
    required double? amount,
  }) {
    if (type == null) {
      return const Left(ValidationFailure('Expense type is required'));
    }
    if (amount == null) {
      return const Left(ValidationFailure('Amount is required'));
    }
    if (amount <= 0) {
      return const Left(ValidationFailure('Amount must be greater than 0'));
    }
    if (!_hasAtMostTwoDecimals(amount)) {
      return const Left(
        ValidationFailure('Amount may have at most 2 decimal places'),
      );
    }
    return const Right(unit);
  }

  static bool _hasAtMostTwoDecimals(double amount) {
    final scaled = amount * 100;
    return (scaled - scaled.roundToDouble()).abs() < 1e-8;
  }
}
