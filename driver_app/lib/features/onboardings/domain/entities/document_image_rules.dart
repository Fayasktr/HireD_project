/// Business rules every document image must satisfy.
class DocumentImageRules {
  DocumentImageRules._();

  static const int maxSizeInBytes = 5 * 1024 * 1024;
  static const int maxSizeInMegabytes = 5;
  static const Set<String> allowedExtensions = {'jpg', 'jpeg', 'png'};
}
