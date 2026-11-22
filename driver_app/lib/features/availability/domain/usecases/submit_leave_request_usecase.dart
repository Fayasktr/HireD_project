import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/leave_request_record.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:driver_app/features/availability/domain/services/availability_calendar_status.dart';
import 'package:fpdart/fpdart.dart';

/// Submits a leave request (`NO` + `PENDING`) for [forDate].
class SubmitLeaveRequestUseCase {
  const SubmitLeaveRequestUseCase(this._repository);

  static const int maxReasonLength = 1000;

  final AvailabilityRepository _repository;

  Future<Either<Failure, LeaveRequestRecord>> call({
    DateTime? forDate,
    String? reason,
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

    final trimmed = reason?.trim();
    final normalized =
        (trimmed == null || trimmed.isEmpty) ? null : trimmed;

    if (normalized != null && normalized.length > maxReasonLength) {
      return const Left(
        ValidationFailure('Leave reason must be at most 1000 characters'),
      );
    }

    return _repository.submitLeaveRequest(
      forDate: forDate,
      reason: normalized,
    );
  }
}
