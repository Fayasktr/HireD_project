import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

typedef PushDataHandler = Future<void> Function(Map<String, dynamic> data);

/// Shows FCM alerts while the app is in the foreground and routes data payloads.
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

  static PushNotificationService? _instance;

  /// Shared instance used by app wiring (optional override in tests).
  static PushNotificationService get instance =>
      _instance ??= PushNotificationService();

  @visibleForTesting
  static set instanceForTest(PushNotificationService? value) =>
      _instance = value;

  static const String androidChannelId = 'hired_high_importance';
  static const String androidChannelName = 'HireD Alerts';
  static const String _androidChannelDescription =
      'Trip and account alerts from HireD';

  static const String _androidIcon = 'ic_stat_hired';

  final FirebaseMessaging _messaging;
  final FlutterLocalNotificationsPlugin _local;
  final List<PushDataHandler> _dataHandlers = [];
  bool _ready = false;

  /// Registers a handler for FCM `data` maps. Returns an unsubscribe callback.
  VoidCallback addDataHandler(PushDataHandler handler) {
    _dataHandlers.add(handler);
    return () => _dataHandlers.remove(handler);
  }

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
        onDidReceiveNotificationResponse: (response) {
          // Local notification taps do not always carry FCM data; ignore.
        },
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
      FirebaseMessaging.onMessage.listen(_onForegroundMessage);
      FirebaseMessaging.onMessageOpenedApp.listen(_onMessageOpened);
      final initial = await _messaging.getInitialMessage();
      if (initial != null) {
        await _dispatchData(initial.data);
      }

      _instance ??= this;
    } catch (e, stack) {
      debugPrint('PushNotificationService.initialize failed: $e');
      debugPrint('$stack');
      _ready = false;
    }
  }

  Future<void> _onForegroundMessage(RemoteMessage message) async {
    await showForegroundMessage(message);
    await _dispatchData(message.data);
  }

  Future<void> _onMessageOpened(RemoteMessage message) async {
    await _dispatchData(message.data);
  }

  Future<void> _dispatchData(Map<String, dynamic> data) async {
    if (data.isEmpty) return;
    for (final handler in List<PushDataHandler>.from(_dataHandlers)) {
      try {
        await handler(Map<String, dynamic>.from(data));
      } catch (e, stack) {
        debugPrint('Push data handler failed: $e');
        debugPrint('$stack');
      }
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
    final body = notification?.body ?? data['body']?.toString() ?? '';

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
