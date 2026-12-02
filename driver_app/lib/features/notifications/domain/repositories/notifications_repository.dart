import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:fpdart/fpdart.dart';

/// Persistence boundary for driver in-app notifications.
abstract class NotificationsRepository {
  Future<Either<Failure, DriverNotificationPage>> getNotifications({
    int page = 1,
    int limit = 20,
  });

  Future<Either<Failure, Unit>> markAsRead(String notificationId);

  Future<Either<Failure, int>> markAllAsRead();
}
