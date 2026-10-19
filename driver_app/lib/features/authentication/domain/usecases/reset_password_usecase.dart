import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

class ResetPasswordUseCase {
  const ResetPasswordUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, Unit>> call({
    required String phone,
    required String otp,
    required String newPassword,
  }) => _repository.resetPassword(
    phone: phone,
    otp: otp,
    newPassword: newPassword,
  );
}
