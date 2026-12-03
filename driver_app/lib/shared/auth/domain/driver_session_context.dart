/// App-wide snapshot of the signed-in driver's account status.
///
/// Updated from [AuthUserBloc] so data-layer routers can choose
/// `/driver-onboarding/*` vs `/driver/me/*` without importing UI.
class DriverSessionContext {
  DriverSessionContext._();

  static String? _accountStatus;

  static String? get accountStatus => _accountStatus;

  static void updateStatus(String? status) {
    final trimmed = status?.trim();
    _accountStatus = (trimmed == null || trimmed.isEmpty) ? null : trimmed;
  }

  static void clear() => _accountStatus = null;

  static bool get isActive {
    final value = _accountStatus?.toUpperCase();
    return value == 'ACTIVE' || value == 'APPROVED';
  }

  /// Profile address / vehicle / region mutations allowed by onboarding APIs.
  static bool get canMutateOnboardingProfile {
    final value = _accountStatus?.toUpperCase();
    return value == 'PENDING_ONBOARDING' || value == 'PENDING';
  }

  /// Prefer onboarding profile APIs while the account is not ACTIVE.
  ///
  /// When status is unknown, keep `/driver/me/*` so ACTIVE sessions are not
  /// accidentally routed before [AuthUserBloc] seeds the snapshot.
  static bool get useOnboardingProfileApis {
    if (isActive) return false;
    final value = _accountStatus?.toUpperCase();
    return value == 'PENDING_ONBOARDING' ||
        value == 'PENDING' ||
        value == 'PENDING_REVIEW' ||
        value == 'SUSPENDED';
  }
}
