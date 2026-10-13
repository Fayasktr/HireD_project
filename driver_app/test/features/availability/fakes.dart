import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/data/datasources/availability_remote_datasource.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/repositories/availability_repository.dart';
import 'package:fpdart/fpdart.dart';

final DateTime kToday = DateTime(2026, 10, 3);

DateTime day(int year, int month, int day) => DateTime(year, month, day);

class FakeAvailabilityRepository implements AvailabilityRepository {
  FakeAvailabilityRepository({
    this.getResult,
    this.saveResult,
    this.removeResult,
  });

  Either<Failure, AvailabilityCalendarSnapshot>? getResult;
  Either<Failure, DriverAvailability>? saveResult;
  Either<Failure, DriverAvailability>? removeResult;

  int getCallCount = 0;
  int saveCallCount = 0;
  int removeCallCount = 0;
  List<DateTime>? lastSavedDates;
  DateTime? lastRemovedDate;

  /// Optional gate so widget tests can observe the loading state mid-flight.
  Future<void> Function()? beforeGet;

  @override
  Future<Either<Failure, AvailabilityCalendarSnapshot>> getAvailability() async {
    getCallCount++;
    final gate = beforeGet;
    if (gate != null) await gate();
    return getResult ??
        Right(
          AvailabilityCalendarSnapshot(
            availability: DriverAvailability(
              driverId: 'DRV-001',
              unavailableDates: [day(2026, 10, 14), day(2026, 10, 15)],
            ),
            tripAssignedDates: [day(2026, 10, 3), day(2026, 10, 5)],
          ),
        );
  }

  @override
  Future<Either<Failure, DriverAvailability>> saveUnavailableDates(
    List<DateTime> unavailableDates,
  ) async {
    saveCallCount++;
    lastSavedDates = List.unmodifiable(unavailableDates);
    return saveResult ??
        Right(
          DriverAvailability(
            driverId: 'DRV-001',
            unavailableDates: unavailableDates,
          ),
        );
  }

  @override
  Future<Either<Failure, DriverAvailability>> removeUnavailableDate(
    DateTime date,
  ) async {
    removeCallCount++;
    lastRemovedDate = date;
    return removeResult ??
        Right(
          DriverAvailability(
            driverId: 'DRV-001',
            unavailableDates: const [],
          ),
        );
  }
}

class FakeAvailabilityRemoteDataSource implements AvailabilityRemoteDataSource {
  FakeAvailabilityRemoteDataSource({
    this.fetchResult,
    this.saveResult,
    this.removeResult,
    this.fetchError,
    this.saveError,
    this.removeError,
  });

  AvailabilityDto? fetchResult;
  AvailabilityDto? saveResult;
  AvailabilityDto? removeResult;
  Exception? fetchError;
  Exception? saveError;
  Exception? removeError;

  int fetchCount = 0;
  int saveCount = 0;
  int removeCount = 0;
  List<String>? lastSavedIsoDates;
  String? lastRemovedIsoDate;

  @override
  Future<AvailabilityDto> fetchAvailability() async {
    fetchCount++;
    final error = fetchError;
    if (error != null) throw error;
    return fetchResult ??
        const AvailabilityDto(
          driverId: 'DRV-001',
          unavailableDates: ['2026-10-14', '2026-10-15'],
          tripAssignedDates: ['2026-10-03', '2026-10-05'],
        );
  }

  @override
  Future<AvailabilityDto> saveUnavailableDates({
    required List<String> unavailableDates,
  }) async {
    saveCount++;
    lastSavedIsoDates = List.unmodifiable(unavailableDates);
    final error = saveError;
    if (error != null) throw error;
    return saveResult ??
        AvailabilityDto(
          driverId: 'DRV-001',
          unavailableDates: unavailableDates,
        );
  }

  @override
  Future<AvailabilityDto> removeUnavailableDate({
    required String date,
  }) async {
    removeCount++;
    lastRemovedIsoDate = date;
    final error = removeError;
    if (error != null) throw error;
    return removeResult ??
        const AvailabilityDto(
          driverId: 'DRV-001',
          unavailableDates: [],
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
