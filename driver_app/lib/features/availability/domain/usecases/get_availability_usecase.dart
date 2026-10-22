import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads saved unavailability and trip-assigned dates for the calendar.
class GetAvailabilityUseCase {
  const GetAvailabilityUseCase(this._repository);

  final AvailabilityRepository _repository;

  Future<Either<Failure, AvailabilityCalendarSnapshot>> call() {
    return _repository.getAvailability();
  }
}
