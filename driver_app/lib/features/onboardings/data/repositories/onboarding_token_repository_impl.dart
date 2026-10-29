import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_token_repository.dart';

/// [OnboardingTokenRepository] backed by secure local storage.
class OnboardingTokenRepositoryImpl implements OnboardingTokenRepository {
  const OnboardingTokenRepositoryImpl(this._local);

  final OnboardingLocalDataSource _local;

  @override
  Future<void> saveOnBoardingToken(String token) =>
      _local.saveOnBoardingToken(token);

  @override
  Future<void> saveOnboardingSession({
    required String onboardingToken,
    required String refreshToken,
  }) =>
      _local.saveOnboardingSession(
        onboardingToken: onboardingToken,
        refreshToken: refreshToken,
      );

  @override
  Future<String?> readOnBoardingToken() => _local.readOnBoardingToken();

  @override
  Future<void> clearOnBoardingToken() => _local.clearOnBoardingToken();
}
