import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

class SendPasswordResetOtpUseCase {
  const SendPasswordResetOtpUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, Unit>> call(String phone) =>
      _repository.sendPasswordResetOtp(phone);
}
