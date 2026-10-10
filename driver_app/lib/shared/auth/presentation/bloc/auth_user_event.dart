import 'package:driver_app/features/authentication/domain/entities/login_result.dart';
import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';

sealed class AuthUserEvent {
  const AuthUserEvent();
}

/// Seed from login summary, then load full profile via `/me`.
class AuthUserSessionStarted extends AuthUserEvent {
  const AuthUserSessionStarted(this.loginResult);

  final LoginResult loginResult;
}

/// Restore profile after cold start when access token already exists.
class AuthUserRestoreRequested extends AuthUserEvent {
  const AuthUserRestoreRequested();
}

/// Refresh `/me` (pull-to-refresh / foreground).
class AuthUserRefreshRequested extends AuthUserEvent {
  const AuthUserRefreshRequested();
}

/// Replace local driver snapshot (rare).
class AuthUserDriverUpdated extends AuthUserEvent {
  const AuthUserDriverUpdated(this.driver);

  final AuthenticatedDriver driver;
}

/// Clear after logout.
class AuthUserCleared extends AuthUserEvent {
  const AuthUserCleared();
}
