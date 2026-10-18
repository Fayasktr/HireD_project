import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/validators/concern_input_validator.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const validator = ConcernInputValidator();

  // Rule 8
  test('should fail when reason is null', () {
    final result = validator.validate(reason: null);
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should fail when Other has no description', () {
    final result = validator.validate(
      reason: ConcernReason.other,
      description: null,
    );
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should fail when Other has blank description', () {
    final result = validator.validate(
      reason: ConcernReason.other,
      description: '  ',
    );
    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
  });

  test('should succeed when Other has a description', () {
    final result = validator.validate(
      reason: ConcernReason.other,
      description: 'Stuck in traffic jam',
    );
    expect(result.isRight(), isTrue);
  });

  test('should succeed for non-Other without description', () {
    final result = validator.validate(
      reason: ConcernReason.scheduleConflict,
    );
    expect(result.isRight(), isTrue);
  });
}
