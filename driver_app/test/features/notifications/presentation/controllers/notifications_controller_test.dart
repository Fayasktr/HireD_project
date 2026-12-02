import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/domain/repositories/notifications_repository.dart';
import 'package:driver_app/features/notifications/domain/usecases/get_driver_notifications_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_all_notifications_read_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_notification_read_usecase.dart';
import 'package:driver_app/features/notifications/presentation/controllers/notifications_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

DriverNotification _n(String id, {bool read = false, String type = 'GENERAL'}) {
  return DriverNotification(
    id: id,
    title: 'Title $id',
    body: 'Body $id',
    type: type,
    data: const {},
    isRead: read,
    createdAt: DateTime.utc(2026, 12, 2),
  );
}

class _FakeRepository implements NotificationsRepository {
  _FakeRepository({required this.pages, this.markReadResult, this.markAllResult});

  /// Pages keyed by 1-based page number.
  final Map<int, Either<Failure, DriverNotificationPage>> pages;
  Either<Failure, Unit>? markReadResult;
  Either<Failure, int>? markAllResult;

  final List<String> markedRead = [];
  int markAllCalls = 0;

  @override
  Future<Either<Failure, DriverNotificationPage>> getNotifications({
    int page = 1,
    int limit = 20,
  }) async =>
      pages[page] ??
      const Right(
        DriverNotificationPage(
          notifications: [],
          totalCount: 0,
          unreadCount: 0,
          hasMore: false,
        ),
      );

  @override
  Future<Either<Failure, Unit>> markAsRead(String notificationId) async {
    markedRead.add(notificationId);
    return markReadResult ?? const Right(unit);
  }

  @override
  Future<Either<Failure, int>> markAllAsRead() async {
    markAllCalls++;
    return markAllResult ?? const Right(0);
  }
}

NotificationsController _controller(_FakeRepository repo, {int pageSize = 2}) {
  return NotificationsController(
    getNotifications: GetDriverNotificationsUseCase(repo),
    markRead: MarkNotificationReadUseCase(repo),
    markAllRead: MarkAllNotificationsReadUseCase(repo),
    pageSize: pageSize,
  );
}

DriverNotificationPage _page(
  List<DriverNotification> items, {
  required int unread,
  bool hasMore = false,
}) =>
    DriverNotificationPage(
      notifications: items,
      totalCount: items.length,
      unreadCount: unread,
      hasMore: hasMore,
    );

void main() {
  group('NotificationsController.refresh', () {
    test('loads items, unread count and NEW / EARLIER groups', () async {
      final repo = _FakeRepository(pages: {
        1: Right(_page([_n('a'), _n('b', read: true)], unread: 1)),
      });
      final controller = _controller(repo);

      await controller.refresh();

      expect(controller.isLoading, isFalse);
      expect(controller.errorMessage, isNull);
      expect(controller.unreadCount, 1);
      expect(controller.newItems.map((n) => n.id), ['a']);
      expect(controller.earlierItems.map((n) => n.id), ['b']);
    });

    test('surfaces the failure message and keeps the list empty', () async {
      final repo = _FakeRepository(pages: {
        1: const Left(NetworkFailure('No internet connection')),
      });
      final controller = _controller(repo);

      await controller.refresh();

      expect(controller.errorMessage, 'No internet connection');
      expect(controller.items, isEmpty);
      expect(controller.unreadCount, 0);
    });
  });

  group('NotificationsController.loadMore', () {
    test('appends the next page without duplicating rows', () async {
      final repo = _FakeRepository(pages: {
        1: Right(_page([_n('a'), _n('b')], unread: 2, hasMore: true)),
        2: Right(_page([_n('b'), _n('c', read: true)], unread: 2)),
      });
      final controller = _controller(repo);
      await controller.refresh();

      await controller.loadMore();

      expect(controller.items.map((n) => n.id), ['a', 'b', 'c']);
      expect(controller.hasMore, isFalse);
    });

    test('does nothing when there is no next page', () async {
      final repo = _FakeRepository(pages: {
        1: Right(_page([_n('a')], unread: 1)),
      });
      final controller = _controller(repo);
      await controller.refresh();

      await controller.loadMore();

      expect(controller.items, hasLength(1));
    });
  });

  group('NotificationsController.markAsRead', () {
    test('marks optimistically and decrements the unread count', () async {
      final repo = _FakeRepository(pages: {
        1: Right(_page([_n('a'), _n('b')], unread: 2)),
      });
      final controller = _controller(repo);
      await controller.refresh();

      await controller.markAsRead(controller.items.first);

      expect(repo.markedRead, ['a']);
      expect(controller.unreadCount, 1);
      expect(controller.newItems.map((n) => n.id), ['b']);
      expect(controller.earlierItems.map((n) => n.id), ['a']);
    });

    test('rolls back when the API call fails', () async {
      final repo = _FakeRepository(
        pages: {1: Right(_page([_n('a')], unread: 1))},
        markReadResult: const Left(ServerFailure()),
      );
      final controller = _controller(repo);
      await controller.refresh();

      await controller.markAsRead(controller.items.first);

      expect(controller.unreadCount, 1);
      expect(controller.items.single.isRead, isFalse);
    });

    test('ignores already-read notifications', () async {
      final repo = _FakeRepository(pages: {
        1: Right(_page([_n('a', read: true)], unread: 0)),
      });
      final controller = _controller(repo);
      await controller.refresh();

      await controller.markAsRead(controller.items.first);

      expect(repo.markedRead, isEmpty);
    });
  });

  group('NotificationsController.markAllAsRead', () {
    test('marks everything read and zeroes the badge', () async {
      final repo = _FakeRepository(pages: {
        1: Right(_page([_n('a'), _n('b', read: true)], unread: 1)),
      });
      final controller = _controller(repo);
      await controller.refresh();

      await controller.markAllAsRead();

      expect(repo.markAllCalls, 1);
      expect(controller.unreadCount, 0);
      expect(controller.newItems, isEmpty);
      expect(controller.earlierItems, hasLength(2));
    });

    test('rolls back when the API call fails', () async {
      final repo = _FakeRepository(
        pages: {1: Right(_page([_n('a')], unread: 1))},
        markAllResult: const Left(ServerFailure()),
      );
      final controller = _controller(repo);
      await controller.refresh();

      await controller.markAllAsRead();

      expect(controller.unreadCount, 1);
      expect(controller.items.single.isRead, isFalse);
    });
  });
}
