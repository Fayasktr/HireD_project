import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/otp_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Sends a forgot-password OTP via [AuthRepository].
class SendForgotPasswordOtpUseCase {
  const SendForgotPasswordOtpUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, OtpResult>> call(String phone) {
    return _repository.sendForgotPasswordOtp(phone);
  }
}
