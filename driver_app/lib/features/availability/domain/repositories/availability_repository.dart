import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:fpdart/fpdart.dart';

/// Persistence boundary for driver unavailability.
abstract class AvailabilityRepository {
  Future<Either<Failure, AvailabilityCalendarSnapshot>> getAvailability();

  Future<Either<Failure, DriverAvailability>> saveUnavailableDates(
    List<DateTime> unavailableDates,
  );

  Future<Either<Failure, DriverAvailability>> removeUnavailableDate(
    DateTime date,
  );
}
