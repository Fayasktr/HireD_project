import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/entities/leave_request_record.dart';
import 'package:fpdart/fpdart.dart';

/// Persistence boundary for driver availability + leave requests.
abstract class AvailabilityRepository {
  Future<Either<Failure, AvailabilityCalendarSnapshot>> getAvailability();

  Future<Either<Failure, LeaveRequestRecord>> confirmAvailability({
    DateTime? forDate,
  });

  Future<Either<Failure, LeaveRequestRecord>> submitLeaveRequest({
    DateTime? forDate,
    String? reason,
  });
}
