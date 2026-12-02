import 'package:driver_app/features/notifications/data/datasources/notifications_remote_datasource.dart';
import 'package:driver_app/features/notifications/data/datasources/notifications_session_reader.dart';
import 'package:driver_app/features/notifications/data/repositories/notifications_repository_impl.dart';
import 'package:driver_app/features/notifications/domain/repositories/notifications_repository.dart';
import 'package:driver_app/features/notifications/domain/usecases/get_driver_notifications_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_all_notifications_read_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_notification_read_usecase.dart';
import 'package:driver_app/features/notifications/presentation/controllers/notifications_controller.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';

/// Feature wiring for notifications.
class NotificationsInjector {
  const NotificationsInjector._();

  static NotificationsController createController({
    NotificationsRepository? repository,
  }) {
    final NotificationsRepository repo = repository ??
        NotificationsRepositoryImpl(
          remote: NotificationsRemoteDataSourceImpl(),
          session: TokenManagerNotificationsSessionReader(
            OnboardingInjector.createTokenManager(),
          ),
        );

    return NotificationsController(
      getNotifications: GetDriverNotificationsUseCase(repo),
      markRead: MarkNotificationReadUseCase(repo),
      markAllRead: MarkAllNotificationsReadUseCase(repo),
    );
  }
}
