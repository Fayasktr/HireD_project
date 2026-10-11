import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/login_result.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:driver_app/features/home/domain/usecases/get_onboarding_status_usecase.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:fpdart/fpdart.dart';

/// Logs in, persists session tokens, and syncs onboarding when needed.
class LoginDriverUseCase {
  const LoginDriverUseCase({
    required this._authRepository,
    required this._local,
    required this._getOnboardingStatus,
  });

  final AuthRepository _authRepository;
  final OnboardingLocalDataSource _local;
  final GetOnboardingStatusUseCase _getOnboardingStatus;

  Future<Either<Failure, LoginResult>> call({
    required String email,
    required String password,
  }) async {
    final outcome = await _authRepository.login(
      email: email,
      password: password,
    );

    return outcome.fold(Left.new, (result) async {
      final tokens = _local.tokens;
      await tokens.saveDriverSession(
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      );

      final onboardingToken = result.onboardingToken;
      if (result.needsOnboardingToken &&
          onboardingToken != null &&
          onboardingToken.isNotEmpty) {
        await tokens.saveOnboardingToken(onboardingToken);
        // Same sync path as splash — updates local onboarding flags.
        await _getOnboardingStatus();
      } else {
        // Active / approved drivers do not keep an onboarding bearer.
        await tokens.clearOnboardingToken();
        if (result.isActive) {
          await _local.setOnboardingCompleted(value: true);
        }
      }

      return Right(result);
    });
  }
}
