import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/online_status/domain/entities/driver_online_status.dart';
import 'package:fpdart/fpdart.dart';

/// Persistence boundary for driver online / offline presence.
abstract class OnlineStatusRepository {
  Future<Either<Failure, DriverOnlineStatus>> getOnlineStatus();

  Future<Either<Failure, DriverOnlineStatus>> updateOnlineStatus({
    required bool isOnline,
  });
}
