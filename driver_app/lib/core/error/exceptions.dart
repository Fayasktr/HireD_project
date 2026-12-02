/// Thrown when the remote API returns a non-success response.
class ServerException implements Exception {
  const ServerException([this.message = 'Something went wrong', this.details]);

  final String message;

  /// Optional `error.details` payload from the API envelope.
  final Map<String, dynamic>? details;

  @override
  String toString() => message;
}

/// Thrown when the API rejects input / business rules (HTTP 400 / 422).
class ValidationException implements Exception {
  const ValidationException([this.message = 'Invalid input']);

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

/// Thrown when the API rejects the request as unauthorized (HTTP 401).
class UnauthorizedException implements Exception {
  const UnauthorizedException([
    this.message = 'Session expired. Please sign in again',
  ]);

  final String message;

  @override
  String toString() => message;
}

/// Thrown when the API reports a conflicting state (HTTP 409).
class ConflictException implements Exception {
  const ConflictException([
    this.message = 'Documents are already under review',
    this.details,
  ]);

  final String message;

  /// Optional `error.details` payload from the API envelope.
  final Map<String, dynamic>? details;

  @override
  String toString() => message;
}

/// Thrown when the API reports the resource was not found (HTTP 404).
class NotFoundException implements Exception {
  const NotFoundException([
    this.message = 'This trip is no longer available',
  ]);

  final String message;

  @override
  String toString() => message;
}
