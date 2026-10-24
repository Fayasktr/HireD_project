import 'package:driver_app/features/authentication/domain/entities/login_result.dart';
import 'package:driver_app/shared/auth/data/models/authenticated_driver_model.dart';
import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';
import 'package:driver_app/shared/auth/domain/repositories/driver_me_repository.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// App-wide authenticated driver state (`/driver-auth/me`).
class AuthUserBloc extends Bloc<AuthUserEvent, AuthUserState> {
  AuthUserBloc(this._repository) : super(const AuthUserInitial()) {
    on<AuthUserSessionStarted>(_onSessionStarted);
    on<AuthUserRestoreRequested>(_onRestore);
    on<AuthUserRefreshRequested>(_onRefresh);
    on<AuthUserDriverUpdated>(_onDriverUpdated);
    on<AuthUserCleared>(_onCleared);
  }

  final DriverMeRepository _repository;

  Future<void> _onSessionStarted(
    AuthUserSessionStarted event,
    Emitter<AuthUserState> emit,
  ) async {
    final seed = _seedFromLogin(event.loginResult);
    emit(AuthUserLoading(driver: seed));
    await _loadMe(emit, fallback: seed);
  }

  Future<void> _onRestore(
    AuthUserRestoreRequested event,
    Emitter<AuthUserState> emit,
  ) async {
    emit(AuthUserLoading(driver: _currentDriver));
    await _loadMe(emit, fallback: _currentDriver);
  }

  Future<void> _onRefresh(
    AuthUserRefreshRequested event,
    Emitter<AuthUserState> emit,
  ) async {
    emit(AuthUserLoading(driver: _currentDriver));
    await _loadMe(emit, fallback: _currentDriver);
  }

  void _onDriverUpdated(
    AuthUserDriverUpdated event,
    Emitter<AuthUserState> emit,
  ) {
    emit(AuthUserLoaded(event.driver));
  }

  void _onCleared(AuthUserCleared event, Emitter<AuthUserState> emit) {
    emit(const AuthUserInitial());
  }

  Future<void> _loadMe(
    Emitter<AuthUserState> emit, {
    AuthenticatedDriver? fallback,
  }) async {
    final result = await _repository.getMe();
    result.fold(
      (failure) {
        if (fallback != null) {
          emit(AuthUserFailure(failure.message, driver: fallback));
        } else {
          emit(AuthUserFailure(failure.message));
        }
      },
      (driver) {
        // Onboarding status can report APPROVED before `/me` flips to
        // ACTIVE. Do not downgrade an already-active shell snapshot.
        if (fallback != null && fallback.isActive && !driver.isActive) {
          emit(AuthUserLoaded(driver.copyWith(status: fallback.status)));
          return;
        }
        emit(AuthUserLoaded(driver));
      },
    );
  }

  AuthenticatedDriver? get _currentDriver => switch (state) {
        AuthUserLoaded(:final driver) => driver,
        AuthUserLoading(:final driver) => driver,
        AuthUserFailure(:final driver) => driver,
        AuthUserInitial() => null,
      };

  AuthenticatedDriver _seedFromLogin(LoginResult login) {
    return AuthenticatedDriverModel.fromLoginSummary(
      id: login.driverId,
      phone: login.phone,
      status: login.status,
    );
  }
}
