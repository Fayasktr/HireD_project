import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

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

/// Ensures the OS allows posting notifications before an FCM token is fetched.
///
/// - **iOS / macOS**: [FirebaseMessaging.requestPermission]
/// - **Android 13+**: runtime `POST_NOTIFICATIONS` via local notifications
abstract class PushNotificationPermission {
  Future<bool> ensureGranted();
}

/// Platform-backed notification permission for Android and Apple.
class PlatformPushNotificationPermission implements PushNotificationPermission {
  PlatformPushNotificationPermission({
    FirebaseMessaging? messaging,
    FlutterLocalNotificationsPlugin? localNotifications,
  })  : _messaging = messaging ?? FirebaseMessaging.instance,
        _local = localNotifications ?? FlutterLocalNotificationsPlugin();

  final FirebaseMessaging _messaging;
  final FlutterLocalNotificationsPlugin _local;

  @override
  Future<bool> ensureGranted() async {
    if (defaultTargetPlatform == TargetPlatform.iOS ||
        defaultTargetPlatform == TargetPlatform.macOS) {
      return _ensureApplePermission();
    }

    if (defaultTargetPlatform == TargetPlatform.android) {
      return _ensureAndroidPermission();
    }

    // Desktop / web: best-effort FCM permission API; never block auth.
    return _ensureApplePermission();
  }

  Future<bool> _ensureApplePermission() async {
    final settings = await _messaging.requestPermission(
      alert: true,
      badge: true,
      sound: true,
    );
    final status = settings.authorizationStatus;
    return status == AuthorizationStatus.authorized ||
        status == AuthorizationStatus.provisional;
  }

  Future<bool> _ensureAndroidPermission() async {
    final android = _local.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    if (android == null) {
      return false;
    }

    return resolveAndroidNotificationPermission(
      alreadyEnabled: await android.areNotificationsEnabled(),
      // Android 13+: shows the system POST_NOTIFICATIONS prompt.
      // Older Android: typically returns true without a dialog.
      request: android.requestNotificationsPermission,
    );
  }
}

/// Shared Android gate used by [PlatformPushNotificationPermission].
///
/// Skips the runtime prompt when notifications are already enabled.
@visibleForTesting
Future<bool> resolveAndroidNotificationPermission({
  required bool? alreadyEnabled,
  required Future<bool?> Function() request,
}) async {
  if (alreadyEnabled == true) {
    return true;
  }
  return await request() == true;
}

/// Firebase Messaging-backed reader for Android / iOS.
class FirebasePushDeviceCredentialsReader
    implements PushDeviceCredentialsReader {
  FirebasePushDeviceCredentialsReader({
    FirebaseMessaging? messaging,
    PushNotificationPermission? permission,
  })  : _messaging = messaging,
        _permission = permission ??
            PlatformPushNotificationPermission(messaging: messaging);

  /// Lazy so permission denial can be unit-tested without initializing Firebase.
  final FirebaseMessaging? _messaging;
  final PushNotificationPermission _permission;

  FirebaseMessaging get _messagingOrDefault =>
      _messaging ?? FirebaseMessaging.instance;

  @override
  Future<PushDeviceCredentials?> read() async {
    try {
      if (!await _permission.ensureGranted()) {
        return null;
      }

      final messaging = _messagingOrDefault;

      if (defaultTargetPlatform == TargetPlatform.iOS) {
        final apnsToken = await messaging.getAPNSToken();
        if (apnsToken == null) {
          return null;
        }
      }

      final token = await messaging.getToken();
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
