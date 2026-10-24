import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/online_status/domain/entities/driver_online_status.dart';
import 'package:driver_app/features/online_status/domain/repositories/online_status_repository.dart';
import 'package:fpdart/fpdart.dart';

class GetOnlineStatusUseCase {
  const GetOnlineStatusUseCase(this._repository);

  final OnlineStatusRepository _repository;

  Future<Either<Failure, DriverOnlineStatus>> call() =>
      _repository.getOnlineStatus();
}
