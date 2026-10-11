import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/repositories/auth_repository.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:fpdart/fpdart.dart';

/// Calls logout API with the stored refresh token, then clears local session.
class LogoutDriverUseCase {
  const LogoutDriverUseCase({
    required this._authRepository,
    required this._local,
  });

  final AuthRepository _authRepository;
  final OnboardingLocalDataSource _local;

  Future<Either<Failure, Unit>> call() async {
    final refreshToken = await _local.tokens.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) {
      await _local.clearSession();
      return const Right(unit);
    }

    final outcome = await _authRepository.logout(refreshToken: refreshToken);
    return outcome.fold(Left.new, (_) async {
      await _local.clearSession();
      return const Right(unit);
    });
  }
}
