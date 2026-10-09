/// Thrown when the remote API returns a non-success response.
class ServerException implements Exception {
  const ServerException([this.message = 'Something went wrong']);

  final String message;

  @override
  String toString() => message;
}

/// Thrown when a required device permission (camera, photos) is denied.
class PermissionException implements Exception {
  const PermissionException([this.message = 'Permission denied']);

  final String message;

  @override
  String toString() => message;
}

/// Thrown when an image cannot be picked or read from the device.
class ImagePickException implements Exception {
  const ImagePickException([this.message = 'Could not select the image']);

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
