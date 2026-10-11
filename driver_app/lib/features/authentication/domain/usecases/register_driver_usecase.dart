import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/register_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Registers a driver with details and OTP via [AuthRepository].
class RegisterDriverUseCase {
  const RegisterDriverUseCase(this._repository);

  final AuthRepository _repository;

  Future<Either<Failure, RegisterResult>> call({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String otp,
  }) {
    return _repository.register(
      name: name,
      email: email,
      phone: phone,
      password: password,
      otp: otp,
    );
  }
}
