import 'package:cached_network_image/cached_network_image.dart';
import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Home app-bar row: avatar + greeting (no Online toggle).
class HomeGreetingHeader extends StatelessWidget {
  const HomeGreetingHeader({
    super.key,
    this.driverName = 'Driver',
    this.profileUrl,
  });

  final String driverName;
  final String? profileUrl;
  bool get isProfilePresent => profileUrl == null ? false : true;

  @override
  Widget build(BuildContext context) {
    final initials = _initials(driverName);
    final greeting = HomeStrings.greetingForHour(DateTime.now().hour);

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space16,
        AppDimensions.screenPaddingH,
        AppDimensions.space12,
      ),
      child: Row(
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.brandLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(color: AppColors.borderBrand),
              image: isProfilePresent
                  ? DecorationImage(
                      image: CachedNetworkImageProvider(profileUrl!),fit: BoxFit.cover
                    )
                  : null,
            ),
            child: SizedBox.square(
              dimension: AppDimensions.iconTileSize - 12,
              child: Center(
                child: !isProfilePresent ? Text(
                  initials,
                  style: AppTextStyles.titleMedium(
                    color: AppColors.primary,
                    fontWeight: FontWeight.w700,
                  ),
                ): null,
              ),
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  greeting,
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
