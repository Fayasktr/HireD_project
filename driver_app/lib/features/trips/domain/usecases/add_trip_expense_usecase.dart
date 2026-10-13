import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/validators/expense_input_validator.dart';
import 'package:fpdart/fpdart.dart';

/// Adds an expense to an Ongoing trip.
class AddTripExpenseUseCase {
  AddTripExpenseUseCase(
    this._repository, {
    this.validator = const ExpenseInputValidator(),
  });

  final TripRepository _repository;
  final ExpenseInputValidator validator;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, Unit>> call({
    required Trip trip,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  }) async {
    if (_inFlight) {
      return const Left(
        ValidationFailure('Expense submit already in progress'),
      );
    }
    if (trip.status != TripStatus.ongoing) {
      return const Left(
        ValidationFailure('Expenses can only be added while Ongoing'),
      );
    }

    final validation = validator.validate(type: type, amount: amount);
    if (validation.isLeft()) return validation;

    _inFlight = true;
    try {
      return await _repository.addExpense(
        tripId: trip.id,
        type: type,
        amount: amount,
        description: description,
        receiptPath: receiptPath,
      );
    } finally {
      _inFlight = false;
    }
  }
}
