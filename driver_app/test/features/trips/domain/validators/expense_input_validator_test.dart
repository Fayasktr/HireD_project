import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/validators/expense_input_validator.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const validator = ExpenseInputValidator();

  // Rule 11
  test('should fail when type is null', () {
    final result = validator.validate(type: null, amount: 10);
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should fail when amount is null', () {
    final result = validator.validate(type: ExpenseType.fuel, amount: null);
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should fail when amount is zero', () {
    final result = validator.validate(type: ExpenseType.fuel, amount: 0);
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should fail when amount is negative', () {
    final result = validator.validate(type: ExpenseType.toll, amount: -5);
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should fail when amount has more than 2 decimal places', () {
    final result = validator.validate(type: ExpenseType.parking, amount: 1.999);
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should succeed for amount with 2 decimal places', () {
    final result = validator.validate(type: ExpenseType.fuel, amount: 99.99);
    expect(result.isRight(), isTrue);
  });

  test('should succeed for whole-number amount', () {
    final result = validator.validate(type: ExpenseType.toll, amount: 120);
    expect(result.isRight(), isTrue);
  });
}
