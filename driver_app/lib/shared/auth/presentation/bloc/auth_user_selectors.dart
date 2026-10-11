import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';

/// Shared reads from [AuthUserState] for presentation layers.
extension AuthUserStateX on AuthUserState {
  AuthenticatedDriver? get driverOrNull => switch (this) {
        AuthUserLoaded(:final driver) => driver,
        AuthUserLoading(:final driver) => driver,
        AuthUserFailure(:final driver) => driver,
        AuthUserInitial() => null,
      };

  String get displayName => driverOrNull?.displayName ?? 'Driver';

  String get displayId => driverOrNull?.displayId ?? '—';

  bool get isActiveDriver => driverOrNull?.isActive ?? false;
}
