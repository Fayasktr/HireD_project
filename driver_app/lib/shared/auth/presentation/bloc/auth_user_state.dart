import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';

sealed class AuthUserState {
  const AuthUserState();
}

class AuthUserInitial extends AuthUserState {
  const AuthUserInitial();
}

class AuthUserLoading extends AuthUserState {
  const AuthUserLoading({this.driver});

  /// Previous driver while refreshing, if any.
  final AuthenticatedDriver? driver;
}

class AuthUserLoaded extends AuthUserState {
  const AuthUserLoaded(this.driver);

  final AuthenticatedDriver driver;
}

class AuthUserFailure extends AuthUserState {
  const AuthUserFailure(this.message, {this.driver});

  final String message;
  final AuthenticatedDriver? driver;
}
