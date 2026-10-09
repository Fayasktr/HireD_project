import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/verify_otp_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Verifies a phone OTP via [AuthRepository].
class VerifyOtpUseCase {
  const VerifyOtpUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, VerifyOtpResult>> call({
    required String phone,
    required String otp,
  }) {
    return _repository.verifyOtp(phone: phone, otp: otp);
  }
}
