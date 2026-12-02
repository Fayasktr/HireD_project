import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/domain/usecases/get_driver_notifications_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_all_notifications_read_usecase.dart';
import 'package:driver_app/features/notifications/domain/usecases/mark_notification_read_usecase.dart';
import 'package:flutter/foundation.dart';

/// Owns the notifications list for the Trips header bell + popover sheet.
///
/// The bell badge reads [unreadCount]; the sheet groups [newItems] /
/// [earlierItems].
class NotificationsController extends ChangeNotifier {
  NotificationsController({
    required this._getNotifications,
    required this._markRead,
    required this._markAllRead,
    this._pageSize = 20,
  });

  final GetDriverNotificationsUseCase _getNotifications;
  final MarkNotificationReadUseCase _markRead;
  final MarkAllNotificationsReadUseCase _markAllRead;
  final int _pageSize;

  List<DriverNotification> _items = const [];
  List<DriverNotification> get items => _items;

  int unreadCount = 0;
  bool isLoading = false;
  bool isLoadingMore = false;
  bool hasMore = false;
  String? errorMessage;

  int _page = 0;

  List<DriverNotification> get newItems =>
      _items.where((n) => n.isUnread).toList(growable: false);

  List<DriverNotification> get earlierItems =>
      _items.where((n) => n.isRead).toList(growable: false);

  Future<void> refresh() async {
    if (isLoading) return;
    isLoading = true;
    errorMessage = null;
    notifyListeners();
    final result = await _getNotifications(page: 1, limit: _pageSize);
    isLoading = false;
    result.fold(
      (failure) => errorMessage = failure.message,
      (page) {
        _items = page.notifications;
        _page = 1;
        unreadCount = page.unreadCount;
        hasMore = page.hasMore;
      },
    );
    notifyListeners();
  }

  Future<void> loadMore() async {
    if (isLoadingMore || !hasMore) return;
    isLoadingMore = true;
    notifyListeners();
    final next = _page + 1;
    final result = await _getNotifications(page: next, limit: _pageSize);
    isLoadingMore = false;
    result.fold(
      (failure) => errorMessage = failure.message,
      (page) {
        final known = _items.map((n) => n.id).toSet();
        _items = [
          ..._items,
          ...page.notifications.where((n) => !known.contains(n.id)),
        ];
        _page = next;
        unreadCount = page.unreadCount;
        hasMore = page.hasMore;
      },
    );
    notifyListeners();
  }

  /// Optimistic mark-read; the row stays in the list and re-groups.
  Future<void> markAsRead(DriverNotification notification) async {
    if (notification.isRead) return;
    final previousCount = unreadCount;
    _items = [
      for (final item in _items)
        if (item.id == notification.id)
          item.copyWith(isRead: true, readAt: DateTime.now().toUtc())
        else
          item,
    ];
    unreadCount = (unreadCount - 1).clamp(0, 1 << 30);
    notifyListeners();

    final result = await _markRead(notification.id);
    result.fold(
      (_) {
        _items = [
          for (final item in _items)
            if (item.id == notification.id)
              item.copyWith(isRead: false)
            else
              item,
        ];
        unreadCount = previousCount;
        notifyListeners();
      },
      (_) {},
    );
  }

  Future<void> markAllAsRead() async {
    if (unreadCount == 0 && _items.every((n) => n.isRead)) return;
    final previousItems = _items;
    final previousCount = unreadCount;
    final now = DateTime.now().toUtc();
    _items = [
      for (final item in _items)
        if (item.isUnread) item.copyWith(isRead: true, readAt: now) else item,
    ];
    unreadCount = 0;
    notifyListeners();

    final result = await _markAllRead();
    result.fold(
      (_) {
        _items = previousItems;
        unreadCount = previousCount;
        notifyListeners();
      },
      (_) {},
    );
  }

  /// Narrow a push wake-up to a badge refresh (pushes mirror REST rows).
  Future<void> refreshForPush() => refresh();
}
