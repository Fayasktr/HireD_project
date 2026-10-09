import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/otp_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Sends a phone OTP and checks email/phone uniqueness via [AuthRepository].
class SendOtpUseCase {
  const SendOtpUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, OtpResult>> call({
    required String email,
    required String phone,
  }) {
    return _repository.sendOtp(email: email, phone: phone);
  }
}
