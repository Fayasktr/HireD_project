import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/online_status/domain/entities/driver_online_status.dart';
import 'package:driver_app/features/online_status/domain/repositories/online_status_repository.dart';
import 'package:driver_app/features/online_status/domain/usecases/get_online_status_usecase.dart';
import 'package:driver_app/features/online_status/domain/usecases/update_online_status_usecase.dart';
import 'package:driver_app/features/online_status/presentation/controllers/online_status_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeOnlineStatusRepository implements OnlineStatusRepository {
  _FakeOnlineStatusRepository({
    this.getResult = const Right(DriverOnlineStatus(isOnline: false)),
    this.updateResult,
  });

  Either<Failure, DriverOnlineStatus> getResult;
  Either<Failure, DriverOnlineStatus>? updateResult;
  bool? lastUpdateValue;

  @override
  Future<Either<Failure, DriverOnlineStatus>> getOnlineStatus() async =>
      getResult;

  @override
  Future<Either<Failure, DriverOnlineStatus>> updateOnlineStatus({
    required bool isOnline,
  }) async {
    lastUpdateValue = isOnline;
    return updateResult ?? Right(DriverOnlineStatus(isOnline: isOnline));
  }
}

void main() {
  group('OnlineStatusController', () {
    test('load sets isOnline from the repository', () async {
      final repo = _FakeOnlineStatusRepository(
        getResult: const Right(DriverOnlineStatus(isOnline: true)),
      );
      final controller = OnlineStatusController(
        getOnlineStatus: GetOnlineStatusUseCase(repo),
        updateOnlineStatus: UpdateOnlineStatusUseCase(repo),
      );

      await controller.load();

      expect(controller.isOnline, isTrue);
      expect(controller.errorMessage, isNull);
      expect(controller.isLoading, isFalse);
    });

    test('setOnline reverts and surfaces the failure message', () async {
      final repo = _FakeOnlineStatusRepository(
        getResult: const Right(DriverOnlineStatus(isOnline: true)),
        updateResult: const Left(
          ConflictFailure(
            'You have an ongoing trip. Finish or close it before going offline.',
          ),
        ),
      );
      final controller = OnlineStatusController(
        getOnlineStatus: GetOnlineStatusUseCase(repo),
        updateOnlineStatus: UpdateOnlineStatusUseCase(repo),
      );
      await controller.load();

      final ok = await controller.setOnline(false);

      expect(ok, isFalse);
      expect(controller.isOnline, isTrue);
      expect(
        controller.errorMessage,
        'You have an ongoing trip. Finish or close it before going offline.',
      );
      expect(repo.lastUpdateValue, isFalse);
    });

    test('setOnline keeps the server value on success', () async {
      final repo = _FakeOnlineStatusRepository(
        getResult: const Right(DriverOnlineStatus(isOnline: false)),
      );
      final controller = OnlineStatusController(
        getOnlineStatus: GetOnlineStatusUseCase(repo),
        updateOnlineStatus: UpdateOnlineStatusUseCase(repo),
      );
      await controller.load();

      final ok = await controller.setOnline(true);

      expect(ok, isTrue);
      expect(controller.isOnline, isTrue);
      expect(controller.errorMessage, isNull);
    });
  });
}
