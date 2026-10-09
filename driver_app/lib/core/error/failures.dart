/// Domain-layer failure used by use cases and the UI.
sealed class Failure {
  const Failure(this.message);

  final String message;
}

class ServerFailure extends Failure {
  const ServerFailure([super.message = 'Something went wrong']);
}

class NetworkFailure extends Failure {
  const NetworkFailure([super.message = 'No internet connection']);
}

/// A required device permission (camera, photos) was denied.
class PermissionFailure extends Failure {
  const PermissionFailure([super.message = 'Permission denied']);
}

/// The device could not pick or read the selected image.
class ImagePickFailure extends Failure {
  const ImagePickFailure([super.message = 'Could not select the image']);
}

/// The input broke a business rule (e.g. wrong file type or size).
class ValidationFailure extends Failure {
  const ValidationFailure([super.message = 'Invalid input']);
}
