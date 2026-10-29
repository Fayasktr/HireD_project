import 'dart:convert';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/network/refreshing_http_client.dart';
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

  test('retries onboarding 401 with renewed onboarding bearer', () async {
    final storage = _MemoryStorage();
    final tokens = TokenManager(storage);
    await tokens.saveOnboardingSession(
      onboardingToken: 'expired-onboarding',
      refreshToken: 'refresh-1',
    );

    var onboardingCalls = 0;
    final inner = MockClient((request) async {
      if (request.url.path.endsWith(ApiConstants.refresh)) {
        return http.Response(
          jsonEncode({
            'data': {
              'accessToken': 'access-2',
              'refreshToken': 'refresh-2',
              'onboardingToken': 'fresh-onboarding',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      }

      onboardingCalls++;
      final auth = request.headers['Authorization'];
      if (auth == 'Bearer expired-onboarding') {
        return http.Response('{"message":"expired"}', 401);
      }
      expect(auth, 'Bearer fresh-onboarding');
      return http.Response(
        jsonEncode({
          'success': true,
          'data': {'status': 'PENDING_ONBOARDING'},
        }),
        200,
        headers: {'content-type': 'application/json'},
      );
    });

    final client = RefreshingHttpClient(
      tokens: tokens,
      inner: inner,
      refresher: SessionRefresher(tokens: tokens, client: inner),
    );

    final response = await client.get(
      Uri.parse('${ApiConstants.baseUrl}${ApiConstants.onboardingStatus}'),
      headers: {'Authorization': 'Bearer expired-onboarding'},
    );

    expect(response.statusCode, 200);
    expect(onboardingCalls, 2);
    expect(await tokens.readOnboardingToken(), 'fresh-onboarding');
    expect(await tokens.readRefreshToken(), 'refresh-2');
  });
}
