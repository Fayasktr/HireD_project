import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/notifications/domain/repositories/notifications_repository.dart';
import 'package:fpdart/fpdart.dart';

class MarkNotificationReadUseCase {
  const MarkNotificationReadUseCase(this._repository);

  final NotificationsRepository _repository;

  Future<Either<Failure, Unit>> call(String notificationId) =>
      _repository.markAsRead(notificationId);
}
