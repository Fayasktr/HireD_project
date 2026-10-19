import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/password_reset_otp_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Verifies a forgot-password OTP and returns a short-lived [resetToken].
class VerifyForgotPasswordOtpUseCase {
  const VerifyForgotPasswordOtpUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, PasswordResetOtpResult>> call({
    required String phone,
    required String otp,
  }) {
    return _repository.verifyForgotPasswordOtp(phone: phone, otp: otp);
  }
}
