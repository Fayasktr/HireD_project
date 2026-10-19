import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/verify_otp_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Verifies a forgot-password OTP via [AuthRepository].
class VerifyForgotPasswordOtpUseCase {
  const VerifyForgotPasswordOtpUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, VerifyOtpResult>> call({
    required String phone,
    required String otp,
  }) {
    return _repository.verifyForgotPasswordOtp(phone: phone, otp: otp);
  }
}
