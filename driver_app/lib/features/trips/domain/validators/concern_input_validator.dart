import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:fpdart/fpdart.dart';

/// Validates concern reason and description (rule 8).
class ConcernInputValidator {
  const ConcernInputValidator();

  Either<Failure, Unit> validate({
    required ConcernReason? reason,
    String? description,
  }) {
    if (reason == null) {
      return const Left(ValidationFailure('A concern reason is required'));
    }
    if (reason == ConcernReason.other) {
      final text = description?.trim() ?? '';
      if (text.isEmpty) {
        return const Left(
          ValidationFailure('Description is required for Other'),
        );
      }
    }
    return const Right(unit);
  }
}
