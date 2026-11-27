import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/handover_checklist.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_entity_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_upload_url.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/entities/vehicle_photo_set.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

const samplePickup = TripLocation(latitude: 9.9772, longitude: 76.2756);
const sampleDrop = TripLocation(latitude: 10.0067, longitude: 76.3626);

const sampleVehiclePhotos = VehiclePhotoSet(
  front: 'front.jpg',
  back: 'back.jpg',
  left: 'left.jpg',
  right: 'right.jpg',
);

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
  TripEntityType entityType = TripEntityType.b2b,
  TripCategory category = TripCategory.delivery,
  TripB2cType? b2cType,
  bool otpRequired = true,
  List<CustomChecklistConfigItem>? customChecklistConfig,
  double? startOdometerReading,
  String? parentTripId,
  int? legIndex,
  List<TripLeg> legs = const [],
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
    entityType: entityType,
    category: category,
    b2cType: b2cType,
    otpRequired: otpRequired,
    customChecklistConfig: customChecklistConfig,
    startOdometerReading: startOdometerReading,
    parentTripId: parentTripId,
    legIndex: legIndex,
    legs: legs,
  );
}

StartTripRequest sampleStartRequest({
  String? selfiePath,
  double startOdometerReading = 1000,
  String startOdometerPhotoPath = 'start-odo.jpg',
  VehiclePhotoSet? vehiclePhotos = sampleVehiclePhotos,
  VehiclePhotoSet? secondaryVehiclePhotos,
  HandoverChecklist? handoverChecklist,
  List<CustomChecklistItemCompletion>? customChecklistItems,
  TripLocation? location,
}) {
  return StartTripRequest(
    selfiePath: selfiePath,
    startOdometerReading: startOdometerReading,
    startOdometerPhotoPath: startOdometerPhotoPath,
    vehiclePhotos: vehiclePhotos,
    secondaryVehiclePhotos: secondaryVehiclePhotos,
    handoverChecklist: handoverChecklist,
    customChecklistItems: customChecklistItems,
    location: location,
  );
}

CloseTripRequest sampleCloseRequest({
  double endOdometerReading = 1010,
  String endOdometerPhotoPath = 'end-odo.jpg',
  VehiclePhotoSet? vehiclePhotos,
  String? otp = '123456',
  double? gpsDistanceKm = 10,
  bool gpsSignalPoor = false,
  String? driverExplanation,
  bool confirmZeroExpenses = false,
  TripLocation? location,
}) {
  return CloseTripRequest(
    endOdometerReading: endOdometerReading,
    endOdometerPhotoPath: endOdometerPhotoPath,
    vehiclePhotos: vehiclePhotos,
    otp: otp,
    gpsDistanceKm: gpsDistanceKm,
    gpsSignalPoor: gpsSignalPoor,
    driverExplanation: driverExplanation,
    confirmZeroExpenses: confirmZeroExpenses,
    location: location,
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
    this.uploadStartSelfieResult,
    this.closeResult,
    this.evidenceUploadResult,
    this.discrepancyExplanationResult,
  });

  Either<Failure, List<Trip>>? tripsResult;
  Either<Failure, Trip>? startResult;
  Either<Failure, Unit> addExpenseResult;
  Either<Failure, Unit> raiseConcernResult;
  Either<Failure, Unit> reportEmergencyResult;
  Either<Failure, Unit> verifyCloseSelfieResult;
  Either<Failure, String>? uploadStartSelfieResult;
  Either<Failure, CloseTripResult>? closeResult;
  Either<Failure, TripEvidenceUploadUrl>? evidenceUploadResult;
  Either<Failure, DiscrepancyExplanationResult>? discrepancyExplanationResult;

  int startCallCount = 0;
  int closeCallCount = 0;
  int verifyCallCount = 0;
  int verifyCloseSelfieCallCount = 0;
  int uploadStartSelfieCallCount = 0;
  int addExpenseCallCount = 0;
  int raiseConcernCallCount = 0;
  int reportEmergencyCallCount = 0;
  int evidenceUploadCallCount = 0;
  int discrepancyExplanationCallCount = 0;

  StartTripRequest? lastStartRequest;
  CloseTripRequest? lastCloseRequest;
  String? lastSelfiePath;
  String? lastUploadStartSelfiePath;
  TripLocation? lastStartLocation;
  DateTime? lastStartTimestamp;
  String? lastOtp;
  String? lastDriverExplanation;
  ExpenseType? lastExpenseType;
  double? lastExpenseAmount;

  @override
  Future<Either<Failure, List<Trip>>> getDriverTrips() async {
    return tripsResult ?? Right([sampleTrip()]);
  }

  @override
  Future<Either<Failure, String>> uploadStartSelfie({
    required String tripId,
    required String localPath,
  }) async {
    uploadStartSelfieCallCount++;
    lastUploadStartSelfiePath = localPath;
    return uploadStartSelfieResult ??
        Right('trip-start-selfies/dummy/$tripId/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee0');
  }

  @override
  Future<Either<Failure, Trip>> startTrip({
    required String tripId,
    required StartTripRequest request,
  }) async {
    startCallCount++;
    lastStartRequest = request;
    lastSelfiePath = request.selfiePath;
    lastStartLocation = request.location;
    return startResult ??
        Right(
          sampleTrip(id: tripId, status: TripStatus.ongoing).copyWith(
            startedAt: DateTime.now().toUtc(),
            startOdometerReading: request.startOdometerReading,
          ),
        );
  }

  @override
  Future<Either<Failure, TripEvidenceUploadUrl>> requestEvidenceUploadUrl({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
  }) async {
    evidenceUploadCallCount++;
    return evidenceUploadResult ??
        Right(
          TripEvidenceUploadUrl(
            objectKey: 'obj/$tripId/${evidenceType.apiValue}',
            uploadUrl: 'https://example.test/u',
            expiresAt: DateTime.utc(2026, 1, 1),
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
  Future<Either<Failure, CloseTripResult>> closeTrip({
    required String tripId,
    required CloseTripRequest request,
  }) async {
    closeCallCount++;
    verifyCallCount++;
    lastCloseRequest = request;
    lastOtp = request.otp;
    return closeResult ??
        Right(
          CloseTripResult(
            trip: sampleTrip(
              id: tripId,
              status: TripStatus.closed,
              walletCreditAmount: 855,
            ).copyWith(completedAt: DateTime.now().toUtc()),
            walletCreditAmount: 855,
          ),
        );
  }

  @override
  Future<Either<Failure, DiscrepancyExplanationResult>>
      submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  }) async {
    discrepancyExplanationCallCount++;
    lastDriverExplanation = driverExplanation;
    return discrepancyExplanationResult ??
        Right(
          DiscrepancyExplanationResult(
            tripId: tripId,
            driverExplanation: driverExplanation,
            payoutHoldStatus: TripPayoutHoldStatus.held,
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
  Future<String> uploadStartSelfie({
    required String tripId,
    required String localPath,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<Trip> startTrip({
    required String tripId,
    required StartTripRequest request,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<TripEvidenceUploadUrl> requestEvidenceUploadUrl({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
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
  Future<CloseTripResult> closeTrip({
    required String tripId,
    required CloseTripRequest request,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<DiscrepancyExplanationResult> submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  }) async {
    throw UnimplementedError();
  }
}
