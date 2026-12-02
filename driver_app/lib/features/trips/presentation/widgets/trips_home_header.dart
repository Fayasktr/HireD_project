import 'package:cached_network_image/cached_network_image.dart';
import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/notifications/presentation/widgets/notifications_bell_button.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Avatar + greeting + notification bell (Trips home header).
class TripsHomeHeader extends StatelessWidget {
  const TripsHomeHeader({
    super.key,
    required this.driverName,
    required this.unreadNotificationCount,
    required this.onNotificationsPressed,
    this.driverProfileUrl,
  });

  final String driverName;

  /// Badge count for the notification bell (0 hides the badge).
  final int unreadNotificationCount;

  /// Called with the bell's context so the popover can anchor to it.
  final ValueChanged<BuildContext> onNotificationsPressed;

  /// Signed-in driver's profile image URL, or `null`.
  final String? driverProfileUrl;

  @override
  Widget build(BuildContext context) {
    final url = driverProfileUrl?.trim();
    final hasUrl = url != null && url.isNotEmpty;

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space16,
        AppDimensions.screenPaddingH,
        AppDimensions.space12,
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: AppColors.brandLight,
              shape: BoxShape.circle,
              border: Border.all(color: AppColors.borderBrand),
            ),
            child: ClipOval(
              child: hasUrl
                  ? CachedNetworkImage(
                      imageUrl: url,
                      fit: BoxFit.cover,
                      placeholder: (context, url) => Center(
                        child: Text(
                          _initials(driverName),
                          style: AppTextStyles.titleMedium(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      errorWidget: (context, url, error) => Center(
                        child: Text(
                          _initials(driverName),
                          style: AppTextStyles.titleMedium(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    )
                  : Center(
                      child: Text(
                        _initials(driverName),
                        style: AppTextStyles.titleMedium(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  TripsStrings.greetingForHour(DateTime.now().hour),
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                Text(
                  driverName,
                  style: AppTextStyles.titleMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          Builder(
            builder: (bellContext) => NotificationsBellButton(
              unreadCount: unreadNotificationCount,
              onPressed: () => onNotificationsPressed(bellContext),
            ),
          ),
        ],
      ),
    );
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return 'DR';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts[1][0]}'.toUpperCase();
  }
}
