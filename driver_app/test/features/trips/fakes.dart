import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

const samplePickup = TripLocation(latitude: 9.9772, longitude: 76.2756);
const sampleDrop = TripLocation(latitude: 10.0067, longitude: 76.3626);

Trip sampleTrip({
  String id = 'hd-1024',
  String code = 'HD-1024',
  String driverId = 'driver-1',
  TripStatus status = TripStatus.assigned,
  bool concernPending = false,
  TripLatestConcern? latestConcern,
  DateTime? scheduledAt,
  double? walletCreditAmount,
  bool hasCloseSelfie = false,
}) {
  return Trip(
    id: id,
    code: code,
    driverId: driverId,
    status: status,
    scheduledAt: scheduledAt ?? DateTime.utc(2026, 10, 12, 5, 0),
    pickup: samplePickup,
    destination: sampleDrop,
    latestConcern:
        latestConcern ??
        (concernPending ? TripLatestConcern.pendingReview() : null),
    walletCreditAmount: walletCreditAmount,
    hasCloseSelfie: hasCloseSelfie,
  );
}

/// Configurable fake for unit tests.
class FakeTripRepository implements TripRepository {
  FakeTripRepository({
    this.tripsResult,
    this.startResult,
    this.addExpenseResult = const Right(unit),
    this.raiseConcernResult = const Right(unit),
    this.reportEmergencyResult = const Right(unit),
    this.verifyCloseSelfieResult = const Right(unit),
    this.verifyOtpResult,
  });

  Either<Failure, List<Trip>>? tripsResult;
  Either<Failure, Trip>? startResult;
  Either<Failure, Unit> addExpenseResult;
  Either<Failure, Unit> raiseConcernResult;
  Either<Failure, Unit> reportEmergencyResult;
  Either<Failure, Unit> verifyCloseSelfieResult;
  Either<Failure, CloseTripResult>? verifyOtpResult;

  int startCallCount = 0;
  int verifyCallCount = 0;
  int verifyCloseSelfieCallCount = 0;
  int addExpenseCallCount = 0;
  int raiseConcernCallCount = 0;
  int reportEmergencyCallCount = 0;

  String? lastSelfiePath;
  TripLocation? lastStartLocation;
  DateTime? lastStartTimestamp;
  String? lastOtp;
  ExpenseType? lastExpenseType;
  double? lastExpenseAmount;

  @override
  Future<Either<Failure, List<Trip>>> getDriverTrips() async {
    return tripsResult ?? Right([sampleTrip()]);
  }

  @override
  Future<Either<Failure, Trip>> startTrip({
    required String tripId,
    required String selfiePath,
    required DateTime timestamp,
    TripLocation? location,
  }) async {
    startCallCount++;
    lastSelfiePath = selfiePath;
    lastStartLocation = location;
    lastStartTimestamp = timestamp;
    return startResult ??
        Right(
          sampleTrip(id: tripId, status: TripStatus.ongoing).copyWith(
            startedAt: timestamp,
          ),
        );
  }

  @override
  Future<Either<Failure, Unit>> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  }) async {
    addExpenseCallCount++;
    lastExpenseType = type;
    lastExpenseAmount = amount;
    return addExpenseResult;
  }

  @override
  Future<Either<Failure, Unit>> raiseConcern({
    required String tripId,
    required ConcernReason reason,
    String? description,
  }) async {
    raiseConcernCallCount++;
    return raiseConcernResult;
  }

  @override
  Future<Either<Failure, Unit>> reportEmergency({
    required String tripId,
    required EmergencyCategory category,
    TripLocation? location,
  }) async {
    reportEmergencyCallCount++;
    return reportEmergencyResult;
  }

  @override
  Future<Either<Failure, Unit>> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  }) async {
    verifyCloseSelfieCallCount++;
    lastSelfiePath = selfiePath;
    return verifyCloseSelfieResult;
  }

  @override
  Future<Either<Failure, CloseTripResult>> verifyTripOtp({
    required String tripId,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
    bool confirmZeroExpenses = false,
  }) async {
    verifyCallCount++;
    lastOtp = otp;
    return verifyOtpResult ??
        Right(
          CloseTripResult(
            trip: sampleTrip(
              id: tripId,
              status: TripStatus.closed,
              walletCreditAmount: 855,
            ).copyWith(completedAt: timestamp),
            walletCreditAmount: 855,
          ),
        );
  }
}

class FakeTripRemoteDataSource implements TripRemoteDataSource {
  FakeTripRemoteDataSource({
    this.trips = const [],
    this.shouldThrowNetwork = false,
  });

  List<Trip> trips;
  bool shouldThrowNetwork;
  int fetchCount = 0;

  @override
  Future<List<Trip>> fetchDriverTrips() async {
    fetchCount++;
    if (shouldThrowNetwork) {
      throw Exception('network');
    }
    return trips;
  }

  @override
  Future<Trip> startTrip({
    required String tripId,
    required String selfiePath,
    required DateTime timestamp,
    TripLocation? location,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<void> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<void> raiseConcern({
    required String tripId,
    required ConcernReason reason,
    String? description,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<void> reportEmergency({
    required String tripId,
    required EmergencyCategory category,
    TripLocation? location,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<void> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<CloseTripResult> verifyTripOtp({
    required String tripId,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
    bool confirmZeroExpenses = false,
  }) async {
    throw UnimplementedError();
  }
}
