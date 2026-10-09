/// Keys for [FlutterSecureStorage] used by the driver app.
class StorageKeys {
  StorageKeys._();

  /// Bearer token returned by register; used only during document onboarding.
  static const String onBoardingToken = 'onBoardingToken';

  /// `true` after a successful `POST .../submit`.
  static const String onboardingCompleted = 'onboardingCompleted';

  static const String documentDrivingLicenceUploaded =
      'documentDrivingLicenceUploaded';
  static const String documentAadhaarUploaded = 'documentAadhaarUploaded';
  static const String documentPanUploaded = 'documentPanUploaded';
  static const String documentPccUploaded = 'documentPccUploaded';
}
