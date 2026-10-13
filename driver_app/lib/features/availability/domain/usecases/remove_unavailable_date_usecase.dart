import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:driver_app/features/availability/domain/services/availability_selection_policy.dart';
import 'package:fpdart/fpdart.dart';

/// Removes one saved unavailable date on the backend.
class RemoveUnavailableDateUseCase {
  const RemoveUnavailableDateUseCase(this._repository);

  final AvailabilityRepository _repository;

  Future<Either<Failure, DriverAvailability>> call(DateTime date) {
    return _repository.removeUnavailableDate(
      AvailabilitySelectionPolicy.dateOnly(date),
    );
  }
}
