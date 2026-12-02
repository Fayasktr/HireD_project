/// Copy for the driver notifications bell + popover sheet.
class NotificationsStrings {
  NotificationsStrings._();

  static const String title = 'Notifications';
  static const String bellLabel = 'Notifications';
  static String bellLabelWithCount(int count) =>
      count > 0 ? 'Notifications, $count unread' : 'Notifications';

  static const String markAllAsRead = 'Mark all as read';
  static const String newGroup = 'NEW';
  static const String earlierGroup = 'EARLIER';
  static const String unreadDot = 'Unread';

  static const String emptyTitle = 'No notifications yet';
  static const String emptyBody =
      'Trip assignments and account updates will show up here.';
  static const String errorTitle = 'Could not load notifications';
  static const String retry = 'Retry';
  static const String loadMore = 'Load more';
  static const String loadingLabel = 'Loading notifications';

  static String timeLabel(DateTime createdAt, DateTime now) {
    final diff = now.difference(createdAt);
    if (diff.inMinutes < 1) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    final day = createdAt.day.toString().padLeft(2, '0');
    final month = createdAt.month.toString().padLeft(2, '0');
    return '$day/$month/${createdAt.year}';
  }
}
