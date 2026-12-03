import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/presentation/content/notifications_strings.dart';
import 'package:driver_app/features/notifications/presentation/controllers/notifications_controller.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';

/// Notifications popover panel — web-style dropdown anchored to the bell.
///
/// No delete / clear-all affordance.
class NotificationsPopoverPanel extends StatelessWidget {
  const NotificationsPopoverPanel({
    required this.controller,
    required this.onNotificationTap,
    super.key,
  });

  final NotificationsController controller;
  final ValueChanged<DriverNotification> onNotificationTap;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(AppDimensions.radiusLg);
    final maxHeight = MediaQuery.sizeOf(context).height * 0.7;

    return Container(
      width: 360,
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: radius,
        border: Border.all(color: AppColors.borderDefault),
        boxShadow: AppDimensions.elevation3,
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: maxHeight),
          child: ListenableBuilder(
            listenable: controller,
            builder: (context, _) {
              return Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      AppDimensions.screenPaddingH,
                      AppDimensions.space8,
                      AppDimensions.screenPaddingH,
                      AppDimensions.space8,
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            NotificationsStrings.title,
                            style: AppTextStyles.titleLarge(),
                          ),
                        ),
                        if (controller.unreadCount > 0)
                          TextButton.icon(
                            onPressed: controller.markAllAsRead,
                            icon: const Icon(Icons.done_all_rounded, size: 18),
                            label: const Text(
                              NotificationsStrings.markAllAsRead,
                            ),
                            style: TextButton.styleFrom(
                              foregroundColor: AppColors.primary,
                              textStyle: AppTextStyles.buttonMedium(),
                              minimumSize: const Size(0, 44),
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppDimensions.space8,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const Divider(),
                  Flexible(
                    child: ColoredBox(color: AppColors.bg, child: _body()),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _body() {
    final items = controller.items;

    if (controller.isLoading && items.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(AppDimensions.space32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: AppDimensions.space16),
            Text(NotificationsStrings.loadingLabel),
          ],
        ),
      );
    }

    if (controller.errorMessage != null && items.isEmpty) {
      return Padding(
        padding: const EdgeInsets.all(AppDimensions.space32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.wifi_off_rounded,
              size: AppDimensions.iconLg,
              color: AppColors.textSecondary,
            ),
            const SizedBox(height: AppDimensions.space8),
            Text(
              NotificationsStrings.errorTitle,
              style: AppTextStyles.titleSmall(),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: AppDimensions.space4),
            Text(
              controller.errorMessage!,
              style: AppTextStyles.bodyMedium(),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: AppDimensions.space24),
            AppButton(
              label: NotificationsStrings.retry,
              onPressed: controller.refresh,
            ),
          ],
        ),
      );
    }

    if (items.isEmpty) {
      return Padding(
        padding: const EdgeInsets.all(AppDimensions.space32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.notifications_none_rounded,
              size: AppDimensions.iconLg,
              color: AppColors.textSecondary,
            ),
            const SizedBox(height: AppDimensions.space8),
            Text(
              NotificationsStrings.emptyTitle,
              style: AppTextStyles.titleSmall(),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: AppDimensions.space4),
            Text(
              NotificationsStrings.emptyBody,
              style: AppTextStyles.bodyMedium(),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      );
    }

    final newItems = controller.newItems;
    final earlierItems = controller.earlierItems;

    return ListView(
      shrinkWrap: true,
      padding: const EdgeInsets.only(bottom: AppDimensions.space16),
      children: [
        if (newItems.isNotEmpty) ...[
          const _GroupLabel(NotificationsStrings.newGroup),
          for (final n in newItems)
            _NotificationCard(
              notification: n,
              onTap: () => onNotificationTap(n),
            ),
        ],
        if (earlierItems.isNotEmpty) ...[
          const _GroupLabel(NotificationsStrings.earlierGroup),
          for (final n in earlierItems)
            _NotificationCard(
              notification: n,
              onTap: () => onNotificationTap(n),
            ),
        ],
        if (controller.hasMore)
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space8,
              AppDimensions.screenPaddingH,
              AppDimensions.space4,
            ),
            child: AppButton(
              label: controller.isLoadingMore
                  ? NotificationsStrings.loadingLabel
                  : NotificationsStrings.loadMore,
              variant: AppButtonVariant.secondary,
              isLoading: controller.isLoadingMore,
              onPressed: controller.isLoadingMore ? null : controller.loadMore,
            ),
          ),
      ],
    );
  }
}

class _GroupLabel extends StatelessWidget {
  const _GroupLabel(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space16,
        AppDimensions.screenPaddingH,
        AppDimensions.space8,
      ),
      child: Text(text, style: AppTextStyles.overline()),
    );
  }
}

/// Small notification card — icon tile, one-line title + time, 2-line body.
class _NotificationCard extends StatelessWidget {
  const _NotificationCard({required this.notification, required this.onTap});

  final DriverNotification notification;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final unread = notification.isUnread;
    final radius = BorderRadius.circular(AppDimensions.radiusLg);

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        0,
        AppDimensions.screenPaddingH,
        AppDimensions.space8,
      ),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: radius,
          boxShadow: AppDimensions.elevation1,
        ),
        child: Material(
          key: ValueKey('notification-card-${notification.id}'),
          color: unread ? AppColors.surfaceSelected : AppColors.surface,
          shape: RoundedRectangleBorder(
            borderRadius: radius,
            side: const BorderSide(color: AppColors.borderDefault),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Semantics(
              button: true,
              label: unread
                  ? '${notification.title}, ${NotificationsStrings.unreadDot}'
                  : notification.title,
              child: Padding(
                padding: const EdgeInsets.all(AppDimensions.space12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _IconTile(type: notification.type, unread: unread),
                    const SizedBox(width: AppDimensions.space12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Text(
                                  notification.title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: AppTextStyles.bodyMedium(
                                    color: AppColors.textPrimary,
                                    fontWeight: unread
                                        ? FontWeight.w600
                                        : FontWeight.w500,
                                  ),
                                ),
                              ),
                              const SizedBox(width: AppDimensions.space8),
                              Padding(
                                padding: const EdgeInsets.only(
                                  top: AppDimensions.space2,
                                ),
                                child: Text(
                                  NotificationsStrings.timeLabel(
                                    notification.createdAt,
                                    DateTime.now(),
                                  ),
                                  style: AppTextStyles.caption(),
                                ),
                              ),
                              if (unread) ...[
                                const SizedBox(width: AppDimensions.space6),
                                Container(
                                  margin: const EdgeInsets.only(
                                    top: AppDimensions.space6,
                                  ),
                                  width: 8,
                                  height: 8,
                                  decoration: const BoxDecoration(
                                    color: AppColors.primary,
                                    shape: BoxShape.circle,
                                  ),
                                ),
                              ],
                            ],
                          ),
                          if (notification.body.isNotEmpty) ...[
                            const SizedBox(height: AppDimensions.space2),
                            Text(
                              notification.body,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: AppTextStyles.bodyMedium(
                                color: unread
                                    ? AppColors.textPrimary
                                    : AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// 36px category tile, mirroring the transaction tile treatment.
class _IconTile extends StatelessWidget {
  const _IconTile({required this.type, required this.unread});

  final String type;
  final bool unread;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        color: unread ? AppColors.surface : AppColors.surfaceAlt,
        borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
      ),
      child: Icon(
        _iconFor(type),
        size: AppDimensions.iconSm,
        color: unread ? AppColors.primary : AppColors.textSecondary,
      ),
    );
  }

  static IconData _iconFor(String type) {
    if (type.startsWith('TRIP_') || type == 'ORDER_CANCELLED') {
      return Icons.directions_car_outlined;
    }
    switch (type) {
      case 'DAILY_AVAILABILITY_PROMPT':
      case 'LEAVE_APPROVED':
      case 'LEAVE_REJECTED':
        return Icons.calendar_month_outlined;
      case 'PAYOUT_CREDITED':
        return Icons.account_balance_wallet_outlined;
      case 'DOCUMENT_REJECTED':
      case 'DOCUMENTS_REJECTED':
      case 'BANK_REJECTED':
      case 'BANK_DOCUMENT_REJECTED':
        return Icons.description_outlined;
      case 'ACCOUNT_ACTIVATED':
      case 'ACCOUNT_SUSPENDED':
        return Icons.person_outline_rounded;
      default:
        return Icons.notifications_none_rounded;
    }
  }
}
