import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/online_status_switch.dart';
import 'package:material_ui/material_ui.dart';
import 'package:cached_network_image/cached_network_image.dart';

/// Avatar + greeting + Online / Offline presence switch (Trips home header).
class TripsHomeHeader extends StatelessWidget {
  const TripsHomeHeader({
    super.key,
    required this.driverName,
    required this.isOnline,
    required this.onOnlineChanged,
    this.onlineToggleEnabled = true,
    this.driverProfileUrl,
  });

  final String driverName;
  final bool isOnline;
  final ValueChanged<bool> onOnlineChanged;
  final bool onlineToggleEnabled;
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
          OnlineStatusSwitch(
            isOnline: isOnline,
            enabled: onlineToggleEnabled,
            onChanged: onOnlineChanged,
          ),
        ],
      ),
    );
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return 'DR';
    if (parts.length == 1) {
      return parts.first.substring(0, 1).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
}
