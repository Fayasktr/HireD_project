import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/notifications/push_device_credentials.dart';
import 'package:driver_app/features/authentication/domain/entities/register_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Registers a driver with details and OTP via [AuthRepository].
///
/// Requests notification permission and attaches FCM credentials when available.
class RegisterDriverUseCase {
  const RegisterDriverUseCase({
    required AuthRepository repository,
    required PushDeviceCredentialsReader pushCredentials,
  })  : _repository = repository,
        _pushCredentials = pushCredentials;

  final AuthRepository _repository;
  final PushDeviceCredentialsReader _pushCredentials;

  Future<Either<Failure, RegisterResult>> call({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String otp,
  }) async {
    final push = await _pushCredentials.read();
    return _repository.register(
      name: name,
      email: email,
      phone: phone,
      password: password,
      otp: otp,
      fcmToken: push?.fcmToken,
      platform: push?.platform,
    );
  }
}
