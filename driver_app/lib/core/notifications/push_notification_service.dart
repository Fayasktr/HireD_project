import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

/// Shows FCM alerts while the app is in the foreground.
///
/// Background / killed delivery is handled by the OS for notification payloads.
/// Foreground messages must be displayed explicitly (Android high-importance
/// channel + local notification).
class PushNotificationService {
  PushNotificationService({
    FirebaseMessaging? messaging,
    FlutterLocalNotificationsPlugin? localNotifications,
  })  : _messaging = messaging ?? FirebaseMessaging.instance,
        _local = localNotifications ?? FlutterLocalNotificationsPlugin();

  static const String androidChannelId = 'hired_high_importance';
  static const String androidChannelName = 'HireD Alerts';
  static const String _androidChannelDescription =
      'Trip and account alerts from HireD';

  /// Drawable resource name under `res/drawable` (no path / extension).
  static const String _androidIcon = 'ic_stat_hired';

  final FirebaseMessaging _messaging;
  final FlutterLocalNotificationsPlugin _local;
  bool _ready = false;

  /// Initializes local notifications and listens for foreground FCM messages.
  ///
  /// Safe to call after adding the plugin: failures are logged and the app
  /// continues. A full stop + rebuild is required once so the native channel
  /// is registered (`MissingPluginException` otherwise).
  Future<void> initialize() async {
    try {
      await _messaging.setForegroundNotificationPresentationOptions(
        alert: true,
        badge: true,
        sound: true,
      );

      const androidInit = AndroidInitializationSettings(_androidIcon);
      const darwinInit = DarwinInitializationSettings(
        requestAlertPermission: false,
        requestBadgePermission: false,
        requestSoundPermission: false,
      );

      await _local.initialize(
        settings: const InitializationSettings(
          android: androidInit,
          iOS: darwinInit,
        ),
      );

      final androidPlugin = _local.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      await androidPlugin?.createNotificationChannel(
        const AndroidNotificationChannel(
          androidChannelId,
          androidChannelName,
          description: _androidChannelDescription,
          importance: Importance.high,
        ),
      );

      _ready = true;
      FirebaseMessaging.onMessage.listen(showForegroundMessage);
    } catch (e, stack) {
      debugPrint('PushNotificationService.initialize failed: $e');
      debugPrint('$stack');
      _ready = false;
    }
  }

  /// Displays a system notification for a foreground [RemoteMessage].
  Future<void> showForegroundMessage(RemoteMessage message) async {
    if (!_ready) return;

    final notification = message.notification;
    final data = message.data;

    final title = notification?.title ??
        data['title']?.toString() ??
        'HireD';
    final body =
        notification?.body ?? data['body']?.toString() ?? '';

    if (notification == null && body.isEmpty && data.isEmpty) {
      return;
    }

    final id = notification?.hashCode ??
        message.messageId?.hashCode ??
        message.hashCode;

    try {
      await _local.show(
        id: id,
        title: title,
        body: body.isEmpty ? null : body,
        notificationDetails: const NotificationDetails(
          android: AndroidNotificationDetails(
            androidChannelId,
            androidChannelName,
            channelDescription: _androidChannelDescription,
            importance: Importance.high,
            priority: Priority.high,
            icon: _androidIcon,
          ),
          iOS: DarwinNotificationDetails(
            presentAlert: true,
            presentBadge: true,
            presentSound: true,
          ),
        ),
      );
    } catch (e) {
      debugPrint('PushNotificationService.showForegroundMessage failed: $e');
    }
  }
}
