import 'package:http/http.dart' as http;

/// Coalesces identical in-flight GET requests so screens do not double-hit APIs.
///
/// Non-GET methods always pass through. Only the first caller owns the
/// underlying [send]; others await a buffered copy of the same response.
class DedupingHttpClient extends http.BaseClient {
  DedupingHttpClient(this._inner);

  final http.Client _inner;
  final Map<String, Future<http.Response>> _inFlightGets = {};

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    if (request.method.toUpperCase() != 'GET') {
      return _inner.send(request);
    }

    final key = _key(request);
    final existing = _inFlightGets[key];
    if (existing != null) {
      final cached = await existing;
      return _asStreamed(cached, request);
    }

    final future = _completeGet(request);
    _inFlightGets[key] = future;
    try {
      final response = await future;
      return _asStreamed(response, request);
    } finally {
      _inFlightGets.remove(key);
    }
  }

  Future<http.Response> _completeGet(http.BaseRequest request) async {
    final streamed = await _inner.send(request);
    return http.Response.fromStream(streamed);
  }

  String _key(http.BaseRequest request) {
    final auth = request.headers['Authorization'] ??
        request.headers['authorization'] ??
        '';
    return '${request.method}|${request.url}|$auth';
  }

  http.StreamedResponse _asStreamed(
    http.Response response,
    http.BaseRequest request,
  ) {
    return http.StreamedResponse(
      Stream<List<int>>.value(response.bodyBytes),
      response.statusCode,
      contentLength: response.contentLength,
      request: request,
      headers: response.headers,
      isRedirect: response.isRedirect,
      persistentConnection: response.persistentConnection,
      reasonPhrase: response.reasonPhrase,
    );
  }

  @override
  void close() {
    _inner.close();
    super.close();
  }
}
