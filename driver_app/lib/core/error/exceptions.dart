/// Thrown when the remote API returns a non-success response.
class ServerException implements Exception {
  const ServerException([this.message = 'Something went wrong']);

  final String message;

  @override
  String toString() => message;
}

/// Thrown when the device cannot reach the remote API.
class NetworkException implements Exception {
  const NetworkException([this.message = 'No internet connection']);

  final String message;

  @override
  String toString() => message;
}
