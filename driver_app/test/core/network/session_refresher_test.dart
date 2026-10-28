import 'dart:convert';

import 'package:driver_app/core/network/session_refresher.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _MemoryStorage extends SecureStorageService {
  final Map<String, String> values = {};

  @override
  Future<void> write(String key, String value) async => values[key] = value;

  @override
  Future<String?> read(String key) async => values[key];

  @override
  Future<void> delete(String key) async => values.remove(key);
}

void main() {
  setUpAll(() {
    dotenv.loadFromString(envString: 'API_BASE_URL=https://api.test/api/v1');
  });

  test('refresh persists rotated access, refresh, and onboarding tokens',
      () async {
    final storage = _MemoryStorage();
    final tokens = TokenManager(storage);
    await tokens.saveOnboardingSession(
      onboardingToken: 'old-onboarding',
      refreshToken: 'old-refresh',
    );

    final client = MockClient((request) async {
      expect(request.method, 'POST');
      expect(request.url.path, endsWith('/driver-auth/refresh'));
      expect(jsonDecode(request.body)['refreshToken'], 'old-refresh');
      return http.Response(
        jsonEncode({
          'data': {
            'accessToken': 'new-access',
            'refreshToken': 'new-refresh',
            'onboardingToken': 'new-onboarding',
          },
        }),
        200,
        headers: {'content-type': 'application/json'},
      );
    });

    final ok = await SessionRefresher(tokens: tokens, client: client).refresh();

    expect(ok, isTrue);
    expect(await tokens.readAccessToken(), 'new-access');
    expect(await tokens.readRefreshToken(), 'new-refresh');
    expect(await tokens.readOnboardingToken(), 'new-onboarding');
  });

  test('refresh clears stale onboarding token when active session omits it',
      () async {
    final storage = _MemoryStorage();
    final tokens = TokenManager(storage);
    await tokens.saveDriverSession(
      accessToken: 'old-access',
      refreshToken: 'old-refresh',
    );
    await tokens.saveOnboardingToken('stale-onboarding');

    final client = MockClient(
      (_) async => http.Response(
        jsonEncode({
          'data': {
            'accessToken': 'new-access',
            'refreshToken': 'new-refresh',
          },
        }),
        200,
        headers: {'content-type': 'application/json'},
      ),
    );

    final ok = await SessionRefresher(tokens: tokens, client: client).refresh();

    expect(ok, isTrue);
    expect(await tokens.readAccessToken(), 'new-access');
    expect(await tokens.readRefreshToken(), 'new-refresh');
    expect(await tokens.readOnboardingToken(), isNull);
  });

  test('refresh clears tokens when refresh endpoint returns 401', () async {
    final storage = _MemoryStorage();
    final tokens = TokenManager(storage);
    await tokens.saveOnboardingSession(
      onboardingToken: 'old-onboarding',
      refreshToken: 'dead-refresh',
    );

    final client = MockClient(
      (_) async => http.Response(
        jsonEncode({'message': 'Invalid or expired refresh token'}),
        401,
        headers: {'content-type': 'application/json'},
      ),
    );

    final ok = await SessionRefresher(tokens: tokens, client: client).refresh();

    expect(ok, isFalse);
    expect(await tokens.readRefreshToken(), isNull);
    expect(await tokens.readOnboardingToken(), isNull);
  });

  test('refresh returns false when no refresh token is stored', () async {
    final tokens = TokenManager(_MemoryStorage());
    final ok = await SessionRefresher(
      tokens: tokens,
      client: MockClient((_) async => fail('should not call network')),
    ).refresh();

    expect(ok, isFalse);
  });
}
