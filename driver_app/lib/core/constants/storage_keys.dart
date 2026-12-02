/// Keys for [FlutterSecureStorage] used by the driver app.
class StorageKeys {
  StorageKeys._();

  /// Bearer token returned by register; used only during document onboarding.
  static const String onBoardingToken = 'onBoardingToken';

  /// Driver session JWT returned once when onboarding is activated.
  static const String accessToken = 'accessToken';

  /// Single refresh JWT slot — registration, login, and token refresh all
  /// overwrite this same key (no separate onboarding refresh storage).
  static const String refreshToken = 'refreshToken';

  /// `true` after a successful login; `false` after logout.
  static const String isLogged = 'isLogged';

  /// `true` after a successful `POST .../submit`.
  static const String onboardingCompleted = 'onboardingCompleted';

  /// `true` after residential address was saved during onboarding.
  static const String isAddressSubmitted = 'isAddressSubmitted';

  /// `true` after vehicle profile was saved during onboarding.
  static const String vehicleDetailsSaved = 'vehicleDetailsSaved';

  /// `true` after operating location was saved during onboarding.
  static const String operatingLocationSaved = 'operatingLocationSaved';

  /// `true` after bank / passbook details were saved during onboarding.
  static const String bankDetailsSaved = 'bankDetailsSaved';

  /// `true` when the driver chose "Skip for now" on the onboarding bank step.
  static const String bankDetailsSkipped = 'bankDetailsSkipped';

  static const String documentDrivingLicenceUploaded =
      'documentDrivingLicenceUploaded';
  static const String documentAadhaarUploaded = 'documentAadhaarUploaded';
  static const String documentPanUploaded = 'documentPanUploaded';
  static const String documentPccUploaded = 'documentPccUploaded';
}
