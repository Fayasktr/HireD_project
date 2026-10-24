import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/reset_password_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:fpdart/fpdart.dart';

/// Sets a new password using a short-lived password-reset [resetToken].
///
/// On success, clears any locally stored access / refresh / onboarding tokens.
/// Does not create a login session.
class ResetPasswordUseCase {
  const ResetPasswordUseCase({
    required AuthRepository authRepository,
    required OnboardingLocalDataSource local,
  })  : _authRepository = authRepository,
        _local = local;

  final AuthRepository _authRepository;
  final OnboardingLocalDataSource _local;

  Future<Either<Failure, ResetPasswordResult>> call({
    required String resetToken,
    required String newPassword,
  }) async {
    final outcome = await _authRepository.resetPassword(
      resetToken: resetToken,
      newPassword: newPassword,
    );

    if (outcome.isLeft()) {
      return outcome;
    }

    await _local.clearSession();
    return outcome;
  }
}
