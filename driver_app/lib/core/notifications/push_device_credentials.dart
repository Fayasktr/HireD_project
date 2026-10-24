import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

/// FCM registration token + API platform value (`android` | `ios`).
///
/// Send both together on login/register when non-null. Omit both when null
/// (permission denied, token unavailable) so older clients stay compatible.
class PushDeviceCredentials {
  const PushDeviceCredentials({
    required this.fcmToken,
    required this.platform,
  });

  final String fcmToken;

  /// API value: `android` or `ios`.
  final String platform;
}

/// Reads optional push credentials after requesting notification permission.
abstract class PushDeviceCredentialsReader {
  Future<PushDeviceCredentials?> read();
}

/// Firebase Messaging-backed reader for Android / iOS.
class FirebasePushDeviceCredentialsReader
    implements PushDeviceCredentialsReader {
  FirebasePushDeviceCredentialsReader({FirebaseMessaging? messaging})
      : _messaging = messaging ?? FirebaseMessaging.instance;

  final FirebaseMessaging _messaging;

  @override
  Future<PushDeviceCredentials?> read() async {
    try {
      final settings = await _messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );

      final status = settings.authorizationStatus;
      if (status != AuthorizationStatus.authorized &&
          status != AuthorizationStatus.provisional) {
        return null;
      }

      if (defaultTargetPlatform == TargetPlatform.iOS) {
        final apnsToken = await _messaging.getAPNSToken();
        if (apnsToken == null) {
          return null;
        }
      }

      final token = await _messaging.getToken();
      if (token == null || token.isEmpty) {
        return null;
      }

      debugPrint('FCM token: $token');

      return PushDeviceCredentials(
        fcmToken: token,
        platform: _platformLabel,
      );
    } catch (_) {
      // Auth must still succeed if FCM is unavailable.
      return null;
    }
  }

  String get _platformLabel {
    switch (defaultTargetPlatform) {
      case TargetPlatform.iOS:
        return 'ios';
      default:
        return 'android';
    }
  }
}
