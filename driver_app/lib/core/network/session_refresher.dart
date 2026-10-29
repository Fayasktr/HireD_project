import 'dart:convert';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/authentication/data/models/refresh_session_result_model.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

/// Calls `POST /driver-auth/refresh` and persists tokens via [TokenManager].
///
/// Uses a raw [http.Client] (never the refreshing interceptor) so refresh
/// cannot recurse. Refresh tokens are single-use — always store the new pair.
///
/// Also renews [onboardingToken] for pending drivers (registration stores a
/// refresh token so expired onboarding bearers can be replaced without
/// re-registering). [RefreshingHttpClient] retries onboarding `401`s with the
/// new bearer afterward.
class SessionRefresher {
  SessionRefresher({
    required this.tokens,
    http.Client? client,
  }) : _client = client ?? http.Client();

  final TokenManager tokens;
  final http.Client _client;

  /// Returns `true` when a new session was saved to local storage.
  ///
  /// On 401 from refresh, clears all tokens so the app can re-auth.
  Future<bool> refresh() async {
    final refreshToken = await tokens.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) {
      return false;
    }

    final uri = Uri.parse('${ApiConstants.baseUrl}${ApiConstants.refresh}');

    try {
      final response = await _client.post(
        uri,
        headers: const {'Content-Type': 'application/json'},
        body: jsonEncode({'refreshToken': refreshToken}),
      );

      final decoded = response.body.isNotEmpty
          ? jsonDecode(response.body) as Map<String, dynamic>
          : <String, dynamic>{};

      if (response.statusCode == 401) {
        await tokens.clearAllTokens();
        return false;
      }

      if (response.statusCode < 200 || response.statusCode >= 300) {
        return false;
      }

      final result = RefreshSessionResultModel.fromJson(decoded);
      if (result.accessToken.isEmpty || result.refreshToken.isEmpty) {
        return false;
      }

      await tokens.saveRefreshedSession(
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        onboardingToken: result.onboardingToken,
      );

      // Temporary: copy rotated tokens from console for API testing.
      debugPrint('Refreshed accessToken: ${result.accessToken}');
      debugPrint('Refreshed refreshToken: ${result.refreshToken}');

      return true;
    } catch (_) {
      return false;
    }
  }
}
