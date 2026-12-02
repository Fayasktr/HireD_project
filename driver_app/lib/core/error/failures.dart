import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';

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

/// Missing or expired auth / onboarding token (HTTP 401).
class UnauthorizedFailure extends Failure {
  const UnauthorizedFailure([
    super.message = 'Session expired. Please sign in again',
  ]);
}

/// Conflicting state such as documents already under review (HTTP 409).
class ConflictFailure extends Failure {
  const ConflictFailure([
    super.message = 'Documents are already under review',
  ]);
}

/// Resource missing or not available to this driver (HTTP 404).
class NotFoundFailure extends Failure {
  const NotFoundFailure([
    super.message = 'This trip is no longer available',
  ]);
}

/// Final close rejected because required OTHER_WORKS checklist steps are
/// incomplete (`error.details.missingChecklistItems` from the API).
class ChecklistIncompleteFailure extends Failure {
  const ChecklistIncompleteFailure(
    super.message, {
    this.missingItems = const [],
  });

  final List<CustomChecklistConfigItem> missingItems;

  String get missingLabels => missingItems.map((e) => e.label).join(', ');
}
