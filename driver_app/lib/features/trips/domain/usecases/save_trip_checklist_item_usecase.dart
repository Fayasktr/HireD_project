import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/save_trip_checklist_item_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Saves one OTHER_WORKS checklist answer on an ongoing trip
/// (`PATCH .../checklist`). Returns the full saved list.
class SaveTripChecklistItemUseCase {
  SaveTripChecklistItemUseCase(this._repository);

  final TripRepository _repository;

  Future<Either<Failure, List<CustomChecklistItemCompletion>>> call({
    required Trip trip,
    required CustomChecklistConfigItem item,
    required SaveTripChecklistItemRequest request,
  }) {
    if (trip.status != TripStatus.ongoing) {
      return Future.value(
        const Left(
          ValidationFailure('Checklist can only be updated while Ongoing'),
        ),
      );
    }
    if (trip.category != TripCategory.otherWorks) {
      return Future.value(
        const Left(
          ValidationFailure('Checklist is only available for Other Works'),
        ),
      );
    }
    if (request.completed) {
      final error = _typedEvidenceError(item, request);
      if (error != null) return Future.value(Left(ValidationFailure(error)));
    }
    return _repository.saveChecklistItem(tripId: trip.id, request: request);
  }

  String? _typedEvidenceError(
    CustomChecklistConfigItem item,
    SaveTripChecklistItemRequest request,
  ) {
    switch (item.type) {
      case CustomChecklistItemType.checkbox:
        return null;
      case CustomChecklistItemType.photo:
        final path = request.photoPath?.trim() ?? '';
        return path.isEmpty ? 'Upload a photo for "${item.label}"' : null;
      case CustomChecklistItemType.number:
        final value = request.value;
        return (value is num && value.isFinite)
            ? null
            : 'Enter a valid number for "${item.label}"';
      case CustomChecklistItemType.text:
        final value = request.value;
        return (value is String && value.trim().isNotEmpty)
            ? null
            : 'Enter details for "${item.label}"';
    }
  }
}