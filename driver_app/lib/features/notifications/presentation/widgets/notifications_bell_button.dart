import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/notifications/presentation/content/notifications_strings.dart';
import 'package:material_ui/material_ui.dart';

/// 44pt notification bell with a primary unread-count badge.
class NotificationsBellButton extends StatelessWidget {
  const NotificationsBellButton({
    required this.unreadCount,
    required this.onPressed,
    super.key,
  });

  final int unreadCount;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: NotificationsStrings.bellLabelWithCount(unreadCount),
      child: InkWell(
        onTap: onPressed,
        customBorder: const CircleBorder(),
        child: SizedBox(
          width: AppDimensions.iconButtonTarget,
          height: AppDimensions.iconButtonTarget,
          child: Stack(
            alignment: Alignment.center,
            children: [
              const Icon(
                Icons.notifications_none_rounded,
                size: AppDimensions.iconMd,
                color: AppColors.textPrimary,
              ),
              if (unreadCount > 0)
                Positioned(
                  top: 2,
                  right: 2,
                  child: Badge.count(count: unreadCount),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
