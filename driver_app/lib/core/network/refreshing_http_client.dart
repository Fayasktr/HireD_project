import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/network/deduping_http_client.dart';
import 'package:driver_app/core/network/http_timeouts.dart';
import 'package:driver_app/core/network/session_refresher.dart';
import 'package:driver_app/core/network/timed_http_client.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:http/http.dart' as http;

/// [http.BaseClient] that refreshes the driver session on API `401` and retries.
///
/// Only authenticated HireD API calls are retried (Authorization present,
/// request targets [ApiConstants.baseUrl], not the refresh endpoint itself).
/// Concurrent 401s share one in-flight refresh (refresh tokens are single-use).
///
/// After a successful refresh, retries use the access bearer — or the
/// onboarding bearer for `/driver-onboarding/*` paths.
///
/// The default inner stack is: timeout → GET dedupe → [http.Client].
class RefreshingHttpClient extends http.BaseClient {
  RefreshingHttpClient({
    required TokenManager tokens,
    http.Client? inner,
    SessionRefresher? refresher,
    Duration timeout = HttpTimeouts.request,
  })  : _tokens = tokens,
        _inner = inner ??
            DedupingHttpClient(
              TimedHttpClient(timeout: timeout),
            ),
        _refresher = refresher ?? SessionRefresher(tokens: tokens);

  final TokenManager _tokens;
  final http.Client _inner;
  final SessionRefresher _refresher;

  Future<bool>? _refreshInFlight;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    final retryCopy =
        request is http.Request ? _copyRequest(request) : null;

    final response = await _inner.send(request);

    if (retryCopy == null ||
        response.statusCode != 401 ||
        !_shouldAttemptRefresh(request)) {
      return response;
    }

    final refreshed = await _refreshSingleFlight();
    if (!refreshed) {
      return response;
    }

    await response.stream.drain<void>();

    final bearer = await _bearerFor(retryCopy.url);
    if (bearer == null || bearer.isEmpty) {
      return http.StreamedResponse(
        const Stream<List<int>>.empty(),
        401,
        request: retryCopy,
      );
    }

    retryCopy.headers['Authorization'] = 'Bearer $bearer';
    return _inner.send(retryCopy);
  }

  Future<bool> _refreshSingleFlight() {
    final existing = _refreshInFlight;
    if (existing != null) return existing;

    final future = _refresher.refresh().whenComplete(() {
      _refreshInFlight = null;
    });
    _refreshInFlight = future;
    return future;
  }

  bool _shouldAttemptRefresh(http.BaseRequest request) {
    final auth = request.headers['Authorization'] ??
        request.headers['authorization'];
    if (auth == null || auth.isEmpty) return false;

    final base = ApiConstants.baseUrl;
    if (base.isEmpty || !request.url.toString().startsWith(base)) {
      return false;
    }

    if (request.url.path.endsWith(ApiConstants.refresh)) {
      return false;
    }

    return true;
  }

  Future<String?> _bearerFor(Uri url) async {
    if (url.path.contains(ApiConstants.driverOnboarding)) {
      return _tokens.readBearerForOnboardingApi();
    }
    return _tokens.readAccessBearer();
  }

  http.Request _copyRequest(http.Request original) {
    return http.Request(original.method, original.url)
      ..followRedirects = original.followRedirects
      ..maxRedirects = original.maxRedirects
      ..persistentConnection = original.persistentConnection
      ..encoding = original.encoding
      ..headers.addAll(original.headers)
      ..bodyBytes = original.bodyBytes;
  }

  @override
  void close() {
    _inner.close();
    super.close();
  }
}
