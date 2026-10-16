import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/data/dto/concern_response_dto.dart';
import 'package:driver_app/features/concern/data/repository/concern_repository_impl.dart';
import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  late FakeConcernRemoteDataSource remote;
  late ConcernRepositoryImpl repository;

  setUp(() {
    remote = FakeConcernRemoteDataSource();
    repository = ConcernRepositoryImpl(remote);
  });

  test('should create a concern via the remote data source', () async {
    final result = await repository.createConcern(
      tripId: 'trip-1024',
      type: ConcernType.preTrip,
      reason: 'VEHICLE_ISSUE',
      description: 'Vehicle is not starting properly.',
    );

    expect(result.isRight(), isTrue);
    expect(result.getRight().toNullable()?.concernId, 'CON-001');
    expect(result.getRight().toNullable()?.status, ConcernStatus.pendingReview);
    expect(remote.createCallCount, 1);
    expect(remote.lastTripId, 'trip-1024');
  });

  test('should include location in emergency create requests', () async {
    await repository.createConcern(
      tripId: 'trip-1024',
      type: ConcernType.emergency,
      reason: 'FLAT_TIRE',
      description: 'Rear tire punctured near pickup.',
      location: const ConcernLocation(latitude: 9.9816, longitude: 76.2999),
    );

    expect(remote.lastRequest?.location?.latitude, 9.9816);
    expect(remote.lastRequest?.type, ConcernType.emergency);
  });

  test('should omit location when not provided', () async {
    await repository.createConcern(
      tripId: 'trip-1024',
      type: ConcernType.emergency,
      reason: 'ACCIDENT',
      description: 'Minor collision, everyone is safe.',
    );

    expect(remote.lastRequest?.location, isNull);
  });

  test('should map network errors to NetworkFailure', () async {
    remote.shouldThrowNetwork = true;

    final result = await repository.createConcern(
      tripId: 'trip-1024',
      type: ConcernType.preTrip,
      reason: 'OTHER',
      description: 'Need clarification on schedule.',
    );

    expect(result.getLeft().toNullable(), isA<NetworkFailure>());
  });

  test('should map unauthorized errors to UnauthorizedFailure', () async {
    remote.shouldThrowUnauthorized = true;

    final result = await repository.createConcern(
      tripId: 'trip-1024',
      type: ConcernType.preTrip,
      reason: 'OTHER',
      description: 'Need clarification on schedule.',
    );

    expect(result.getLeft().toNullable(), isA<UnauthorizedFailure>());
  });

  test('should map conflict errors to ConflictFailure', () async {
    remote.shouldThrowConflict = true;

    final result = await repository.createConcern(
      tripId: 'trip-1024',
      type: ConcernType.preTrip,
      reason: 'OTHER',
      description: 'Need clarification on schedule.',
    );

    expect(result.getLeft().toNullable(), isA<ConflictFailure>());
  });

  test('should return concern history from remote', () async {
    remote.history = [
      ConcernHistoryItemDto(
        id: 'CON-001',
        tripId: 'trip-1024',
        type: 'PRE_TRIP',
        reason: 'VEHICLE_ISSUE',
        description: 'Vehicle is not starting properly.',
        status: 'PENDING_REVIEW',
        createdAt: '2026-10-05T10:00:00Z',
      ),
    ];

    final result = await repository.getConcernHistory();

    expect(result.isRight(), isTrue);
    expect(result.getRight().toNullable()?.single.id, 'CON-001');
  });

  test('should map history network errors to NetworkFailure', () async {
    remote.shouldThrowNetwork = true;

    final result = await repository.getConcernHistory();

    expect(result.getLeft().toNullable(), isA<NetworkFailure>());
  });
}
