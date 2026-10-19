import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/reset_password_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Resets a driver password after forgot-password OTP verification.
class ResetPasswordUseCase {
  const ResetPasswordUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, ResetPasswordResult>> call({
    required String phone,
    required String otp,
    required String newPassword,
  }) {
    return _repository.resetPassword(
      phone: phone,
      otp: otp,
      newPassword: newPassword,
    );
  }
}
