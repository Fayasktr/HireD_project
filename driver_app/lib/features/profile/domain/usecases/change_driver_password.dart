import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Signed-in change password — requires current password verification.
class ChangeDriverPassword {
  const ChangeDriverPassword(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, Unit>> call({
    required String currentPassword,
    required String newPassword,
    required String confirmNewPassword,
  }) {
    if (currentPassword.isEmpty) {
      return Future.value(
        const Left(ValidationFailure('Current password is required')),
      );
    }
    final newError = Validator.validatePassword(newPassword);
    if (newError != null) {
      return Future.value(Left(ValidationFailure(newError)));
    }
    if (newPassword != confirmNewPassword) {
      return Future.value(
        const Left(
          ValidationFailure(
            'New passwords do not match. Please check and try again.',
          ),
        ),
      );
    }
    if (currentPassword == newPassword) {
      return Future.value(
        const Left(
          ValidationFailure(
            'New password must be different from your current password.',
          ),
        ),
      );
    }
    return _repository.changePassword(
      currentPassword: currentPassword,
      newPassword: newPassword,
    );
  }
}
