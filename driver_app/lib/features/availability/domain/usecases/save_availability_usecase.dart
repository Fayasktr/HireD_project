import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:driver_app/features/availability/domain/services/availability_selection_policy.dart';
import 'package:fpdart/fpdart.dart';

/// Persists the full draft of unavailable dates in one request.
class SaveAvailabilityUseCase {
  const SaveAvailabilityUseCase(
    this._repository, {
    this.policy = const AvailabilitySelectionPolicy(),
  });

  final AvailabilityRepository _repository;
  final AvailabilitySelectionPolicy policy;

  Future<Either<Failure, DriverAvailability>> call({
    required List<DateTime> unavailableDates,
    required DateTime today,
    required Set<DateTime> tripAssignedDates,
  }) async {
    final normalized = policy.normalizeUnavailableDates(unavailableDates);

    for (final date in normalized) {
      if (!policy.canMarkUnavailable(
        date: date,
        today: today,
        tripAssignedDates: tripAssignedDates,
      )) {
        return const Left(
          ValidationFailure('One or more dates cannot be marked unavailable'),
        );
      }
    }

    return _repository.saveUnavailableDates(normalized);
  }
}
