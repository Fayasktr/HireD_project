import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/data/datasource/concern_remote_datasource.dart';
import 'package:driver_app/features/concern/data/dto/concern_request_dto.dart';
import 'package:driver_app/features/concern/data/dto/concern_response_dto.dart';
import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/entities/create_concern_result.dart';
import 'package:driver_app/features/concern/domain/repositories/concern_repository.dart';
import 'package:driver_app/features/concern/domain/services/concern_location_service.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:fpdart/fpdart.dart';

const samplePickup = TripLocation(latitude: 9.9772, longitude: 76.2756);
const sampleDrop = TripLocation(latitude: 10.0067, longitude: 76.3626);

Trip sampleTrip({
  String id = 'trip-1024',
  String code = 'HD-1024',
  TripStatus status = TripStatus.assigned,
}) {
  return Trip(
    id: id,
    code: code,
    driverId: 'driver-1',
    status: status,
    scheduledAt: DateTime.utc(2026, 10, 12, 5, 0),
    pickup: samplePickup,
    destination: sampleDrop,
    pickupAddress: 'Pickup',
    dropAddress: 'Drop',
  );
}

Concern sampleConcern({
  String id = 'CON-001',
  String tripId = 'trip-1024',
  ConcernType type = ConcernType.preTrip,
  String reason = 'VEHICLE_ISSUE',
  ConcernStatus status = ConcernStatus.pendingReview,
  ConcernLocation? location,
}) {
  return Concern(
    id: id,
    tripId: tripId,
    type: type,
    reason: reason,
    description: 'Vehicle is not starting properly.',
    status: status,
    createdAt: DateTime.utc(2026, 10, 5, 10),
    location: location,
  );
}

/// Configurable fake repository for unit tests.
class FakeConcernRepository implements ConcernRepository {
  FakeConcernRepository({
    this.createResult = const Right(
      CreateConcernResult(
        concernId: 'CON-001',
        status: ConcernStatus.pendingReview,
      ),
    ),
    this.historyResult = const Right([]),
    this.getByIdResult,
  });

  Either<Failure, CreateConcernResult> createResult;
  Either<Failure, List<Concern>> historyResult;
  Either<Failure, Concern>? getByIdResult;

  int createCallCount = 0;
  int historyCallCount = 0;
  int getByIdCallCount = 0;
  String? lastGetById;

  String? lastTripId;
  ConcernType? lastType;
  String? lastReason;
  String? lastDescription;
  ConcernLocation? lastLocation;
  String? lastHistoryTripId;
  ConcernType? lastHistoryType;

  Duration? createDelay;

  @override
  Future<Either<Failure, CreateConcernResult>> createConcern({
    required String tripId,
    required ConcernType type,
    required String reason,
    required String description,
    ConcernLocation? location,
  }) async {
    createCallCount++;
    lastTripId = tripId;
    lastType = type;
    lastReason = reason;
    lastDescription = description;
    lastLocation = location;
    if (createDelay != null) {
      await Future<void>.delayed(createDelay!);
    }
    return createResult;
  }

  @override
  Future<Either<Failure, List<Concern>>> getConcernHistory({
    String? tripId,
    ConcernType? type,
  }) async {
    historyCallCount++;
    lastHistoryTripId = tripId;
    lastHistoryType = type;
    return historyResult;
  }

  @override
  Future<Either<Failure, Concern>> getConcernById(String concernId) async {
    getByIdCallCount++;
    lastGetById = concernId;
    return getByIdResult ?? Right(sampleConcern(id: concernId));
  }
}

class FakeConcernRemoteDataSource implements ConcernRemoteDataSource {
  FakeConcernRemoteDataSource({
    this.createResponse,
    this.history = const [],
    this.byId,
    this.shouldThrowNetwork = false,
    this.shouldThrowUnauthorized = false,
    this.shouldThrowServer = false,
    this.shouldThrowConflict = false,
  });

  CreateConcernResponseDto? createResponse;
  List<ConcernHistoryItemDto> history;
  ConcernHistoryItemDto? byId;
  bool shouldThrowNetwork;
  bool shouldThrowUnauthorized;
  bool shouldThrowServer;
  bool shouldThrowConflict;

  int createCallCount = 0;
  int getByIdCallCount = 0;
  ConcernRequestDto? lastRequest;
  String? lastTripId;
  String? lastGetById;

  @override
  Future<CreateConcernResponseDto> createConcern({
    required String tripId,
    required ConcernRequestDto request,
  }) async {
    createCallCount++;
    lastTripId = tripId;
    lastRequest = request;
    if (shouldThrowNetwork) {
      throw const NetworkException();
    }
    if (shouldThrowUnauthorized) {
      throw const UnauthorizedException();
    }
    if (shouldThrowConflict) {
      throw const ConflictException();
    }
    if (shouldThrowServer) {
      throw const ServerException();
    }
    return createResponse ??
        const CreateConcernResponseDto(
          success: true,
          message: 'Concern created successfully',
          concernId: 'CON-001',
          status: 'PENDING_REVIEW',
        );
  }

  @override
  Future<List<ConcernHistoryItemDto>> fetchConcernHistory({
    String? tripId,
    ConcernType? type,
  }) async {
    if (shouldThrowNetwork) {
      throw const NetworkException();
    }
    return history;
  }

  @override
  Future<ConcernHistoryItemDto> fetchConcernById(String concernId) async {
    getByIdCallCount++;
    lastGetById = concernId;
    if (shouldThrowNetwork) {
      throw const NetworkException();
    }
    if (shouldThrowServer) {
      throw const ServerException();
    }
    return byId ??
        ConcernHistoryItemDto(
          id: concernId,
          tripId: 'trip-1024',
          type: 'PRE_TRIP',
          reason: 'VEHICLE_ISSUE',
          description: 'Vehicle is not starting properly.',
          status: 'PENDING_REVIEW',
          createdAt: '2026-10-05T10:00:00Z',
        );
  }
}

class FakeConcernLocationService implements ConcernLocationService {
  FakeConcernLocationService({this.location, this.fail = false});

  ConcernLocation? location;
  bool fail;
  int callCount = 0;

  @override
  Future<ConcernLocation?> currentLocation() async {
    callCount++;
    if (fail) return null;
    return location;
  }
}
