/// Default timeouts for HireD Driver API calls.
abstract final class HttpTimeouts {
  /// Connect + full response wait (covers most JSON + light uploads).
  static const Duration request = Duration(seconds: 45);

  /// Longer window when a dedicated upload client is used.
  static const Duration upload = Duration(seconds: 90);
}
