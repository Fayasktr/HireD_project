import 'dart:async';

import 'package:driver_app/core/network/http_timeouts.dart';
import 'package:http/http.dart' as http;

/// Applies a per-request timeout around [http.Client.send].
class TimedHttpClient extends http.BaseClient {
  TimedHttpClient({
    http.Client? inner,
    this.timeout = HttpTimeouts.request,
  }) : _inner = inner ?? http.Client();

  final http.Client _inner;
  final Duration timeout;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) {
    return _inner.send(request).timeout(
      timeout,
      onTimeout: () {
        throw TimeoutException(
          'Request timed out after ${timeout.inSeconds}s',
          timeout,
        );
      },
    );
  }

  @override
  void close() {
    _inner.close();
    super.close();
  }
}
