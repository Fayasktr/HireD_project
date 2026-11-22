import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/leave_request_record.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:driver_app/features/availability/domain/services/availability_calendar_status.dart';
import 'package:fpdart/fpdart.dart';

/// Marks the driver available for [forDate] (defaults to tomorrow server-side).
class ConfirmAvailabilityUseCase {
  const ConfirmAvailabilityUseCase(this._repository);

  final AvailabilityRepository _repository;

  Future<Either<Failure, LeaveRequestRecord>> call({
    DateTime? forDate,
    DateTime? today,
  }) async {
    if (forDate != null) {
      final day = AvailabilityCalendarStatus.dateOnly(forDate);
      final todayOnly =
          AvailabilityCalendarStatus.dateOnly(today ?? DateTime.now());
      if (day.isBefore(todayOnly)) {
        return const Left(ValidationFailure('Date cannot be in the past'));
      }
    }
    return _repository.confirmAvailability(forDate: forDate);
  }
}
