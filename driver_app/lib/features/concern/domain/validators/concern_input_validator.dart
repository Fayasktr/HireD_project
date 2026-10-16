import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_reason.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:fpdart/fpdart.dart';

/// Validates concern form input (rules: reason required, description 10–300).
class ConcernInputValidator {
  const ConcernInputValidator();

  static const int minDescriptionLength = 10;
  static const int maxDescriptionLength = 300;

  /// Whether the submit action should be enabled.
  bool canSubmit({required String? reason, required String description}) {
    final trimmedReason = reason?.trim() ?? '';
    if (trimmedReason.isEmpty) return false;

    final length = description.trim().length;
    return length >= minDescriptionLength && length <= maxDescriptionLength;
  }

  /// Full validation returning a domain [Failure] on rule breach.
  Either<Failure, Unit> validate({
    required ConcernType type,
    required String? reason,
    required String description,
  }) {
    final trimmedReason = reason?.trim() ?? '';
    if (trimmedReason.isEmpty) {
      return const Left(ValidationFailure('A concern reason is required'));
    }
    if (!_isReasonAllowedForType(type: type, reasonApiValue: trimmedReason)) {
      return const Left(
        ValidationFailure('Reason is not valid for this concern type'),
      );
    }

    final trimmedDescription = description.trim();
    if (trimmedDescription.length < minDescriptionLength) {
      return const Left(
        ValidationFailure(
          'Description must be at least $minDescriptionLength characters',
        ),
      );
    }
    if (trimmedDescription.length > maxDescriptionLength) {
      return const Left(
        ValidationFailure(
          'Description must be at most $maxDescriptionLength characters',
        ),
      );
    }

    return const Right(unit);
  }

  bool _isReasonAllowedForType({
    required ConcernType type,
    required String reasonApiValue,
  }) {
    return switch (type) {
      ConcernType.preTrip => PreTripConcernReason.values.any(
        (r) => r.apiValue == reasonApiValue,
      ),
      ConcernType.emergency => EmergencyConcernReason.values.any(
        (r) => r.apiValue == reasonApiValue,
      ),
    };
  }
}
