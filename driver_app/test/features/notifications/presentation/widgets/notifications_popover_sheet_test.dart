import 'dart:async';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/domain/repositories/notifications_repository.dart';
import 'package:driver_app/features/notifications/domain/usecases/get_driver_notifications_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_all_notifications_read_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_notification_read_usecase.dart';
import 'package:driver_app/features/notifications/presentation/content/notifications_strings.dart';
import 'package:driver_app/features/notifications/presentation/controllers/notifications_controller.dart';
import 'package:driver_app/features/notifications/presentation/widgets/notifications_bell_button.dart';
import 'package:driver_app/features/notifications/presentation/widgets/notifications_popover_sheet.dart';
import 'package:driver_app/shared/widgets/app_bottom_sheet.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

DriverNotification _n(
  String id, {
  bool read = false,
  String title = 'Trip assigned',
}) =>
    DriverNotification(
      id: id,
      title: title,
      body: 'Body $id',
      type: 'TRIP_ASSIGNED',
      data: const {'tripId': 't1'},
      isRead: read,
      createdAt: DateTime.now().subtract(const Duration(minutes: 5)),
    );

class _FakeRepository implements NotificationsRepository {
  _FakeRepository(this.result);

  Either<Failure, DriverNotificationPage> result;
  final List<String> markedRead = [];
  int markAllCalls = 0;

  @override
  Future<Either<Failure, DriverNotificationPage>> getNotifications({
    int page = 1,
    int limit = 20,
  }) async =>
      result;

  @override
  Future<Either<Failure, Unit>> markAsRead(String notificationId) async {
    markedRead.add(notificationId);
    return const Right(unit);
  }

  @override
  Future<Either<Failure, int>> markAllAsRead() async {
    markAllCalls++;
    return const Right(1);
  }
}

NotificationsController _controller(_FakeRepository repo) =>
    NotificationsController(
      getNotifications: GetDriverNotificationsUseCase(repo),
      markRead: MarkNotificationReadUseCase(repo),
      markAllRead: MarkAllNotificationsReadUseCase(repo),
    );

Future<NotificationsController> _pumpSheet(
  WidgetTester tester,
  _FakeRepository repo, {
  ValueChanged<DriverNotification>? onTap,
}) async {
  final controller = _controller(repo);
  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: Scaffold(
        body: Builder(
          builder: (context) => TextButton(
            onPressed: () => showAppBottomSheet<void>(
              context: context,
              builder: (_) => NotificationsPopoverSheet(
                controller: controller,
                onNotificationTap: onTap ?? (_) {},
              ),
            ),
            child: const Text('open'),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pump();
  unawaited(controller.refresh());
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
  return controller;
}

void main() {
  group('NotificationsBellButton', () {
    testWidgets('shows the badge count and fires on tap', (tester) async {
      var taps = 0;
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            body: NotificationsBellButton(
              unreadCount: 3,
              onPressed: () => taps++,
            ),
          ),
        ),
      );

      expect(find.text('3'), findsOneWidget);
      expect(
        find.bySemanticsLabel(RegExp(r'Notifications, 3 unread')),
        findsOneWidget,
      );

      await tester.tap(find.byType(NotificationsBellButton));
      expect(taps, 1);
    });

    testWidgets('hides the badge at zero unread', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: const Scaffold(
            body: NotificationsBellButton(unreadCount: 0, onPressed: _noop),
          ),
        ),
      );

      expect(find.byType(Badge), findsNothing);
      expect(
        find.bySemanticsLabel(RegExp(r'^Notifications$')),
        findsOneWidget,
      );
    });
  });

  group('NotificationsPopoverSheet', () {
    testWidgets('groups NEW and EARLIER with mark-all-as-read',
        (tester) async {
      final repo = _FakeRepository(
        Right(
          DriverNotificationPage(
            notifications: [_n('a'), _n('b', read: true, title: 'Old news')],
            totalCount: 2,
            unreadCount: 1,
            hasMore: false,
          ),
        ),
      );
      final controller = await _pumpSheet(tester, repo);

      expect(find.text(NotificationsStrings.title), findsOneWidget);
      expect(find.text(NotificationsStrings.newGroup), findsOneWidget);
      expect(find.text(NotificationsStrings.earlierGroup), findsOneWidget);
      expect(find.text(NotificationsStrings.markAllAsRead), findsOneWidget);
      expect(find.text('Trip assigned'), findsOneWidget);
      expect(find.text('Old news'), findsOneWidget);
      // Each notification renders as its own small card.
      expect(find.byKey(const ValueKey('notification-card-a')), findsOneWidget);
      expect(find.byKey(const ValueKey('notification-card-b')), findsOneWidget);
      expect(find.byIcon(Icons.directions_car_outlined), findsNWidgets(2));

      await tester.tap(find.text(NotificationsStrings.markAllAsRead));
      await tester.pump();

      expect(repo.markAllCalls, 1);
      expect(controller.unreadCount, 0);
      expect(find.text(NotificationsStrings.markAllAsRead), findsNothing);
    });

    testWidgets('shows the empty state when there are no notifications',
        (tester) async {
      final repo = _FakeRepository(
        const Right(
          DriverNotificationPage(
            notifications: [],
            totalCount: 0,
            unreadCount: 0,
            hasMore: false,
          ),
        ),
      );
      await _pumpSheet(tester, repo);

      expect(find.text(NotificationsStrings.emptyTitle), findsOneWidget);
      expect(find.text(NotificationsStrings.emptyBody), findsOneWidget);
    });

    testWidgets('shows an error with retry when loading fails',
        (tester) async {
      final repo = _FakeRepository(
        const Left(NetworkFailure('No internet connection')),
      );
      await _pumpSheet(tester, repo);

      expect(find.text(NotificationsStrings.errorTitle), findsOneWidget);
      expect(find.text(NotificationsStrings.retry), findsOneWidget);

      repo.result = Right(
        DriverNotificationPage(
          notifications: [_n('a')],
          totalCount: 1,
          unreadCount: 1,
          hasMore: false,
        ),
      );
      await tester.tap(find.text(NotificationsStrings.retry));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.text('Trip assigned'), findsOneWidget);
    });

    testWidgets('tapping a row forwards the notification', (tester) async {
      DriverNotification? tapped;
      final repo = _FakeRepository(
        Right(
          DriverNotificationPage(
            notifications: [_n('a')],
            totalCount: 1,
            unreadCount: 1,
            hasMore: false,
          ),
        ),
      );
      await _pumpSheet(tester, repo, onTap: (n) => tapped = n);

      await tester.tap(find.text('Trip assigned'));
      await tester.pump();

      expect(tapped?.id, 'a');
    });
  });
}

void _noop() {}
