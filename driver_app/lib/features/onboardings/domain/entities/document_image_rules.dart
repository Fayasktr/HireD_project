/// Business rules every document image must satisfy.
class DocumentImageRules {
  DocumentImageRules._();

  /// Matches the driver-onboarding API limit (10 MiB).
  static const int maxSizeInBytes = 10 * 1024 * 1024;
  static const int maxSizeInMegabytes = 10;
  static const Set<String> allowedExtensions = {'jpg', 'jpeg', 'png'};
}
