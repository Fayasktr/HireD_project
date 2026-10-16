import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/data/dto/concern_response_dto.dart';
import 'package:driver_app/features/concern/data/repository/concern_repository_impl.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  late FakeConcernRemoteDataSource remote;
  late ConcernRepositoryImpl repository;

  setUp(() {
    remote = FakeConcernRemoteDataSource(
      byId: const ConcernHistoryItemDto(
        id: 'con-9',
        tripId: 'trip-1',
        type: 'EMERGENCY',
        reason: 'FLAT_TIRE',
        description: 'Rear tire punctured near pickup.',
        status: 'APPROVED',
        createdAt: '2026-10-16T06:45:00.000Z',
        remark: 'Reviewed and approved by operations.',
      ),
    );
    repository = ConcernRepositoryImpl(remote);
  });

  test('should map get-by-id response to Concern with remark', () async {
    final result = await repository.getConcernById('con-9');

    expect(result.isRight(), isTrue);
    final concern = result.getOrElse((_) => sampleConcern());
    expect(concern.id, 'con-9');
    expect(concern.status, ConcernStatus.approved);
    expect(concern.remark, 'Reviewed and approved by operations.');
    expect(remote.getByIdCallCount, 1);
    expect(remote.lastGetById, 'con-9');
  });

  test('should map network errors to NetworkFailure', () async {
    remote.shouldThrowNetwork = true;

    final result = await repository.getConcernById('con-9');

    expect(result.getLeft().toNullable(), isA<NetworkFailure>());
  });
}
