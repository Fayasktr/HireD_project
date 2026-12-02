import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/domain/repositories/notifications_repository.dart';
import 'package:fpdart/fpdart.dart';

class GetDriverNotificationsUseCase {
  const GetDriverNotificationsUseCase(this._repository);

  final NotificationsRepository _repository;

  Future<Either<Failure, DriverNotificationPage>> call({
    int page = 1,
    int limit = 20,
  }) =>
      _repository.getNotifications(page: page, limit: limit);
}
