import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

class VerifyPasswordResetOtpUseCase {
  const VerifyPasswordResetOtpUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, String>> call({
    required String phone,
    required String otp,
  }) => _repository.verifyPasswordResetOtp(phone: phone, otp: otp);
}
