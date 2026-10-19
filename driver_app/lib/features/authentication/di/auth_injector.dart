import 'package:driver_app/core/notifications/push_device_credentials.dart';
import 'package:driver_app/features/authentication/data/datasources/auth_remote_datasource.dart';
import 'package:driver_app/features/authentication/data/repositories/auth_repository_impl.dart';
import 'package:driver_app/features/authentication/domain/usecases/login_driver_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/logout_driver_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/register_driver_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/reset_password_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/send_forgot_password_otp_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/verify_forgot_password_otp_usecase.dart';
import 'package:driver_app/features/home/data/repositories/onboarding_status_repository_impl.dart';
import 'package:driver_app/features/home/domain/usecases/get_onboarding_status_usecase.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/splash/domain/usecases/resolve_startup_destination_usecase.dart';

/// Builds the object graph for authentication use cases.
class AuthInjector {
  AuthInjector._();

  static AuthRepositoryImpl createAuthRepository() => AuthRepositoryImpl(
        AuthRemoteDataSourceImpl(client: OnboardingInjector.createApiClient()),
      );

  static PushDeviceCredentialsReader createPushDeviceCredentialsReader() =>
      FirebasePushDeviceCredentialsReader();

  static RegisterDriverUseCase createRegisterDriverUseCase() =>
      RegisterDriverUseCase(
        repository: createAuthRepository(),
        pushCredentials: createPushDeviceCredentialsReader(),
      );

  static LoginDriverUseCase createLoginDriverUseCase() {
    final local = OnboardingInjector.createLocalDataSource();
    return LoginDriverUseCase(
      authRepository: createAuthRepository(),
      local: local,
      getOnboardingStatus: GetOnboardingStatusUseCase(
        OnboardingStatusRepositoryImpl(
          remote: OnboardingInjector.createRemoteDataSource(),
          local: local,
        ),
      ),
      pushCredentials: createPushDeviceCredentialsReader(),
    );
  }

  static LogoutDriverUseCase createLogoutDriverUseCase() => LogoutDriverUseCase(
        authRepository: createAuthRepository(),
        local: OnboardingInjector.createLocalDataSource(),
      );

  static SendForgotPasswordOtpUseCase createSendForgotPasswordOtpUseCase() =>
      SendForgotPasswordOtpUseCase(createAuthRepository());

  static VerifyForgotPasswordOtpUseCase
      createVerifyForgotPasswordOtpUseCase() =>
          VerifyForgotPasswordOtpUseCase(createAuthRepository());

  static ResetPasswordUseCase createResetPasswordUseCase() =>
      ResetPasswordUseCase(
        authRepository: createAuthRepository(),
        local: OnboardingInjector.createLocalDataSource(),
      );

  /// Same resume routing used by splash after a successful login.
  static ResolveStartupDestinationUseCase createResolveStartupDestination() {
    final local = OnboardingInjector.createLocalDataSource();
    return ResolveStartupDestinationUseCase(
      local: local,
      getOnboardingStatus: GetOnboardingStatusUseCase(
        OnboardingStatusRepositoryImpl(
          remote: OnboardingInjector.createRemoteDataSource(),
          local: local,
        ),
      ),
    );
  }
}
