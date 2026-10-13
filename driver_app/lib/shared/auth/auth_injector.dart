import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/shared/auth/data/datasources/driver_me_remote_datasource.dart';
import 'package:driver_app/shared/auth/data/repositories/driver_me_repository_impl.dart';
import 'package:driver_app/shared/auth/domain/repositories/driver_me_repository.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';

/// Builds shared authenticated-user dependencies.
class AuthSessionInjector {
  AuthSessionInjector._();

  static DriverMeRepository createDriverMeRepository() {
    return DriverMeRepositoryImpl(
      remote: DriverMeRemoteDataSourceImpl(
        client: OnboardingInjector.createApiClient(),
      ),
      tokens: OnboardingInjector.createTokenManager(),
    );
  }

  static AuthUserBloc createAuthUserBloc() =>
      AuthUserBloc(createDriverMeRepository());
}
