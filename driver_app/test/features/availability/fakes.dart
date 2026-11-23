import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/availability/data/datasources/availability_remote_datasource.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/data/dto/leave_request_dto.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/entities/leave_request_record.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:fpdart/fpdart.dart';

final DateTime kToday = DateTime(2026, 11, 23);

DateTime day(int year, int month, int day) => DateTime(year, month, day);

AvailabilityCalendarSnapshot sampleSnapshot({
  TomorrowAvailabilityStatus tomorrowStatus =
      TomorrowAvailabilityStatus.notMarked,
}) {
  return AvailabilityCalendarSnapshot(
    availability: DriverAvailability(
      driverId: '11111111-1111-4111-8111-111111111111',
      driverCode: 'DRV-101',
      unavailableDates: [day(2026, 11, 26)],
      pendingLeaveDates: [day(2026, 11, 25)],
      rejectedLeaveDates: [day(2026, 11, 27)],
    ),
    tripAssignedDates: [day(2026, 11, 24)],
    tomorrow: TomorrowAvailability(
      forDate: day(2026, 11, 24),
      status: tomorrowStatus,
    ),
  );
}

LeaveRequestRecord sampleLeaveRecord({
  String responseStatus = 'NO',
  String requestStatus = 'PENDING',
  String? reason = 'Family medical appointment',
}) {
  return LeaveRequestRecord(
    id: '33333333-3333-4333-8333-333333333333',
    driverId: '11111111-1111-4111-8111-111111111111',
    forDate: day(2026, 11, 24),
    responseStatus: responseStatus,
    requestStatus: requestStatus,
    reason: reason,
    reviewedByAdminId: null,
    reviewedAt: null,
    reviewReason: null,
    promptSentAt: DateTime.utc(2026, 11, 23, 12, 30),
    escalatedAt: null,
    createdAt: DateTime.utc(2026, 11, 23, 12, 36),
    updatedAt: DateTime.utc(2026, 11, 23, 12, 36),
  );
}

class FakeTokenManager extends TokenManager {
  FakeTokenManager({this.accessToken = 'test-access-token'})
      : super(SecureStorageService());

  String? accessToken;

  @override
  Future<String?> readAccessToken() async => accessToken;
}

class FakeAvailabilityRepository implements AvailabilityRepository {
  FakeAvailabilityRepository({
    this.getResult,
    this.confirmResult,
    this.leaveResult,
  });

  Either<Failure, AvailabilityCalendarSnapshot>? getResult;
  Either<Failure, LeaveRequestRecord>? confirmResult;
  Either<Failure, LeaveRequestRecord>? leaveResult;

  int getCallCount = 0;
  int confirmCallCount = 0;
  int leaveCallCount = 0;
  DateTime? lastConfirmForDate;
  DateTime? lastLeaveForDate;
  String? lastLeaveReason;

  Future<void> Function()? beforeGet;

  @override
  Future<Either<Failure, AvailabilityCalendarSnapshot>> getAvailability() async {
    getCallCount++;
    final gate = beforeGet;
    if (gate != null) await gate();
    return getResult ?? Right(sampleSnapshot());
  }

  @override
  Future<Either<Failure, LeaveRequestRecord>> confirmAvailability({
    DateTime? forDate,
  }) async {
    confirmCallCount++;
    lastConfirmForDate = forDate;
    return confirmResult ??
        Right(
          sampleLeaveRecord(
            responseStatus: 'YES',
            requestStatus: 'APPROVED',
            reason: null,
          ),
        );
  }

  @override
  Future<Either<Failure, LeaveRequestRecord>> submitLeaveRequest({
    DateTime? forDate,
    String? reason,
  }) async {
    leaveCallCount++;
    lastLeaveForDate = forDate;
    lastLeaveReason = reason;
    return leaveResult ?? Right(sampleLeaveRecord(reason: reason));
  }
}

class FakeAvailabilityRemoteDataSource implements AvailabilityRemoteDataSource {
  FakeAvailabilityRemoteDataSource({
    this.fetchResult,
    this.confirmResult,
    this.leaveResult,
    this.fetchError,
    this.confirmError,
    this.leaveError,
  });

  AvailabilityDto? fetchResult;
  LeaveRequestDto? confirmResult;
  LeaveRequestDto? leaveResult;
  Exception? fetchError;
  Exception? confirmError;
  Exception? leaveError;

  int fetchCount = 0;
  int confirmCount = 0;
  int leaveCount = 0;
  String? lastAccessToken;
  String? lastConfirmForDate;
  String? lastLeaveForDate;
  String? lastLeaveReason;

  @override
  Future<AvailabilityDto> fetchAvailability({
    required String accessToken,
  }) async {
    fetchCount++;
    lastAccessToken = accessToken;
    final error = fetchError;
    if (error != null) throw error;
    return fetchResult ??
        AvailabilityDto(
          driverId: '11111111-1111-4111-8111-111111111111',
          driverCode: 'DRV-101',
          unavailableDates: const ['2026-11-26'],
          pendingLeaveDates: const ['2026-11-25'],
          rejectedLeaveDates: const ['2026-11-27'],
          tripAssignedDates: const ['2026-11-24'],
          tomorrow: const TomorrowAvailabilityDto(
            forDate: '2026-11-24',
            status: 'NOT_MARKED',
          ),
        );
  }

  @override
  Future<LeaveRequestDto> confirmAvailability({
    required String accessToken,
    String? forDate,
  }) async {
    confirmCount++;
    lastAccessToken = accessToken;
    lastConfirmForDate = forDate;
    final error = confirmError;
    if (error != null) throw error;
    return confirmResult ??
        LeaveRequestDto(
          id: '22222222-2222-4222-8222-222222222222',
          driverId: '11111111-1111-4111-8111-111111111111',
          forDate: forDate ?? '2026-11-24',
          responseStatus: 'YES',
          requestStatus: 'APPROVED',
          reason: null,
          reviewedByAdminId: null,
          reviewedAt: null,
          reviewReason: null,
          promptSentAt: '2026-11-23T12:30:00.000Z',
          escalatedAt: null,
          createdAt: '2026-11-23T12:30:00.000Z',
          updatedAt: '2026-11-23T12:35:00.000Z',
        );
  }

  @override
  Future<LeaveRequestDto> submitLeaveRequest({
    required String accessToken,
    String? forDate,
    String? reason,
  }) async {
    leaveCount++;
    lastAccessToken = accessToken;
    lastLeaveForDate = forDate;
    lastLeaveReason = reason;
    final error = leaveError;
    if (error != null) throw error;
    return leaveResult ??
        LeaveRequestDto(
          id: '33333333-3333-4333-8333-333333333333',
          driverId: '11111111-1111-4111-8111-111111111111',
          forDate: forDate ?? '2026-11-24',
          responseStatus: 'NO',
          requestStatus: 'PENDING',
          reason: reason,
          reviewedByAdminId: null,
          reviewedAt: null,
          reviewReason: null,
          promptSentAt: '2026-11-23T12:30:00.000Z',
          escalatedAt: null,
          createdAt: '2026-11-23T12:36:00.000Z',
          updatedAt: '2026-11-23T12:36:00.000Z',
        );
  }
}

NetworkException networkError([String message = 'No internet connection']) =>
    NetworkException(message);

ServerException serverError([String message = 'Something went wrong']) =>
    ServerException(message);

UnauthorizedException unauthorizedError([
  String message = 'Session expired. Please sign in again',
]) =>
    UnauthorizedException(message);
