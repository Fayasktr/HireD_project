import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/validators/concern_input_validator.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const validator = ConcernInputValidator();

  group('canSubmit', () {
    // Rule 1 — reason required
    test('should return false when reason is null', () {
      expect(
        validator.canSubmit(reason: null, description: 'Enough detail here'),
        isFalse,
      );
    });

    test('should return false when reason is blank', () {
      expect(
        validator.canSubmit(reason: '  ', description: 'Enough detail here'),
        isFalse,
      );
    });

    // Rule 2 — description 10–300
    test('should return false when description is shorter than 10 chars', () {
      expect(
        validator.canSubmit(
          reason: 'VEHICLE_ISSUE',
          description: 'too short', // 9
        ),
        isFalse,
      );
    });

    test('should return true when description is exactly 10 chars', () {
      expect(
        validator.canSubmit(reason: 'VEHICLE_ISSUE', description: '1234567890'),
        isTrue,
      );
    });

    test('should return true when description is exactly 300 chars', () {
      expect(
        validator.canSubmit(reason: 'VEHICLE_ISSUE', description: 'a' * 300),
        isTrue,
      );
    });

    test('should return false when description is longer than 300 chars', () {
      expect(
        validator.canSubmit(reason: 'VEHICLE_ISSUE', description: 'a' * 301),
        isFalse,
      );
    });

    test('should trim description when checking length', () {
      expect(
        validator.canSubmit(
          reason: 'VEHICLE_ISSUE',
          description: '  1234567890  ',
        ),
        isTrue,
      );
    });

    test('should return false when trimmed description is empty', () {
      expect(
        validator.canSubmit(reason: 'VEHICLE_ISSUE', description: '   '),
        isFalse,
      );
    });
  });

  group('validate', () {
    test('should fail when reason is missing', () {
      final result = validator.validate(
        type: ConcernType.preTrip,
        reason: null,
        description: 'Enough detail here',
      );
      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    });

    test('should fail when description is below minimum', () {
      final result = validator.validate(
        type: ConcernType.preTrip,
        reason: 'VEHICLE_ISSUE',
        description: 'short',
      );
      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    });

    test('should fail when description exceeds maximum', () {
      final result = validator.validate(
        type: ConcernType.emergency,
        reason: 'FLAT_TIRE',
        description: 'x' * 301,
      );
      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    });

    test('should succeed for valid pre-trip input', () {
      final result = validator.validate(
        type: ConcernType.preTrip,
        reason: 'SCHEDULE_CONFLICT',
        description: 'I have another booking at the same time.',
      );
      expect(result.isRight(), isTrue);
    });

    test('should succeed for valid emergency input', () {
      final result = validator.validate(
        type: ConcernType.emergency,
        reason: 'ACCIDENT',
        description: 'Minor collision, everyone is safe.',
      );
      expect(result.isRight(), isTrue);
    });

    test('should fail when pre-trip reason is used for emergency', () {
      final result = validator.validate(
        type: ConcernType.emergency,
        reason: 'SCHEDULE_CONFLICT',
        description: 'Enough detail for validation.',
      );
      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    });

    test('should fail when emergency reason is used for pre-trip', () {
      final result = validator.validate(
        type: ConcernType.preTrip,
        reason: 'FLAT_TIRE',
        description: 'Enough detail for validation.',
      );
      expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    });
  });
}
