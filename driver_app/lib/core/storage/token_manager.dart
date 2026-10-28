import 'package:driver_app/core/constants/storage_keys.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';

/// Shared secure-storage manager for driver auth + onboarding tokens.
///
/// - [accessToken]: driver session bearer (login / refresh / approval)
/// - [refreshToken]: **one** secure-storage key shared by registration, login,
///   and refresh — never a separate onboarding refresh slot
/// - [onBoardingToken]: short-lived; only for pending onboarding APIs
///
/// After admin approval, call [discardOnboardingTokenIfApproved] (or
/// [clearOnboardingToken]) so later calls use the access token only.
class TokenManager {
  TokenManager(this._storage);

  final SecureStorageService _storage;

  Future<String?> readAccessToken() => _storage.read(StorageKeys.accessToken);

  Future<String?> readRefreshToken() => _storage.read(StorageKeys.refreshToken);

  Future<String?> readOnboardingToken() =>
      _storage.read(StorageKeys.onBoardingToken);

  Future<void> saveOnboardingToken(String token) =>
      _storage.write(StorageKeys.onBoardingToken, token);

  Future<void> saveRefreshToken(String token) =>
      _storage.write(StorageKeys.refreshToken, token);

  /// Persists the registration pair without marking the driver logged in.
  ///
  /// [refreshToken] powers [SessionRefresher] when onboarding APIs return 401.
  Future<void> saveOnboardingSession({
    required String onboardingToken,
    required String refreshToken,
  }) async {
    await saveOnboardingToken(onboardingToken);
    await saveRefreshToken(refreshToken);
  }

  Future<void> clearOnboardingToken() =>
      _storage.delete(StorageKeys.onBoardingToken);

  Future<bool> isLogged() => _storage.readBool(StorageKeys.isLogged);

  Future<void> setLogged({required bool value}) =>
      _storage.writeBool(StorageKeys.isLogged, value);

  /// Persists the driver session pair and marks the user logged in.
  Future<void> saveDriverSession({
    required String accessToken,
    required String refreshToken,
  }) async {
    await _storage.write(StorageKeys.accessToken, accessToken);
    await _storage.write(StorageKeys.refreshToken, refreshToken);
    await setLogged(value: true);
  }

  /// Persists tokens returned by `POST /driver-auth/refresh`.
  ///
  /// Always replaces access + refresh (refresh tokens are single-use).
  /// Pending drivers get a replacement [onboardingToken]; approved/active
  /// refreshes omit it — clear any stale onboarding bearer so later calls
  /// cannot keep sending an expired onboarding JWT.
  Future<void> saveRefreshedSession({
    required String accessToken,
    required String refreshToken,
    String? onboardingToken,
  }) async {
    await saveDriverSession(
      accessToken: accessToken,
      refreshToken: refreshToken,
    );

    if (onboardingToken != null && onboardingToken.isNotEmpty) {
      await saveOnboardingToken(onboardingToken);
    } else {
      await clearOnboardingToken();
    }
  }

  /// Prefer onboarding bearer while onboarding APIs still apply; else access.
  Future<String?> readBearerForOnboardingApi() async {
    final onboarding = await readOnboardingToken();
    if (onboarding != null && onboarding.isNotEmpty) return onboarding;
    return readAccessToken();
  }

  Future<String?> readAccessBearer() => readAccessToken();

  /// Drops the onboarding token once the driver is approved / active.
  Future<void> discardOnboardingTokenIfApproved(
    OnboardingStatus status,
  ) async {
    if (status.isApproved) {
      await clearOnboardingToken();
    }
  }

  /// Clears all auth/onboarding tokens and the logged-in flag.
  Future<void> clearAllTokens() async {
    await clearOnboardingToken();
    await _storage.delete(StorageKeys.accessToken);
    await _storage.delete(StorageKeys.refreshToken);
    await setLogged(value: false);
  }
}
