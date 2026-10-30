import 'package:driver_app/core/notifications/push_device_credentials.dart';
import 'package:flutter_test/flutter_test.dart';

class _DeniedPermission implements PushNotificationPermission {
  @override
  Future<bool> ensureGranted() async => false;
}

class _GrantedPermission implements PushNotificationPermission {
  @override
  Future<bool> ensureGranted() async => true;
}

void main() {
  group('FirebasePushDeviceCredentialsReader', () {
    test('returns null when notification permission is denied', () async {
      final reader = FirebasePushDeviceCredentialsReader(
        permission: _DeniedPermission(),
      );

      expect(await reader.read(), isNull);
    });

    test(
      'returns null when permission granted but messaging is unavailable',
      () async {
        // No FirebaseMessaging injected → getToken path throws → caught as null.
        final reader = FirebasePushDeviceCredentialsReader(
          permission: _GrantedPermission(),
        );

        expect(await reader.read(), isNull);
      },
    );
  });

  group('resolveAndroidNotificationPermission', () {
    test('skips request when notifications are already enabled', () async {
      var requestCalls = 0;

      final granted = await resolveAndroidNotificationPermission(
        alreadyEnabled: true,
        request: () async {
          requestCalls++;
          return false;
        },
      );

      expect(granted, isTrue);
      expect(requestCalls, 0);
    });

    test('requests permission when not already enabled', () async {
      var requestCalls = 0;

      final granted = await resolveAndroidNotificationPermission(
        alreadyEnabled: false,
        request: () async {
          requestCalls++;
          return true;
        },
      );

      expect(granted, isTrue);
      expect(requestCalls, 1);
    });

    test('returns false when the system denies the prompt', () async {
      final granted = await resolveAndroidNotificationPermission(
        alreadyEnabled: null,
        request: () async => false,
      );

      expect(granted, isFalse);
    });
  });
}
