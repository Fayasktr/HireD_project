import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

/// Avatar + greeting + Online availability toggle (Figma Home header).
class TripsHomeHeader extends StatelessWidget {
  const TripsHomeHeader({
    super.key,
    required this.driverName,
    required this.isOnline,
    required this.onOnlineChanged,
  });

  final String driverName;
  final bool isOnline;
  final ValueChanged<bool> onOnlineChanged;

  @override
  Widget build(BuildContext context) {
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
              shape: BoxShape.circle,
              border: Border.all(color: AppColors.borderBrand),
            ),
            child: SizedBox.square(
              dimension: 44,
              child: Center(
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
          _OnlineToggle(isOnline: isOnline, onChanged: onOnlineChanged),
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

class _OnlineToggle extends StatelessWidget {
  const _OnlineToggle({
    required this.isOnline,
    required this.onChanged,
  });

  final bool isOnline;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: isOnline ? AppColors.successLight : AppColors.warningLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(
          color: isOnline ? AppColors.successBorder : AppColors.warningBorder,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.only(
          left: AppDimensions.space12,
          right: AppDimensions.space4,
          top: AppDimensions.space4,
          bottom: AppDimensions.space4,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                color: isOnline ? AppColors.success : AppColors.warning,
                shape: BoxShape.circle,
              ),
              child: const SizedBox.square(dimension: 8),
            ),
            const SizedBox(width: AppDimensions.space8),
            Text(
              isOnline ? TripsStrings.online : TripsStrings.offline,
              style: AppTextStyles.caption(
                color: isOnline ? AppColors.successText : AppColors.warningText,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(width: AppDimensions.space4),
            SizedBox(
              height: 28,
              child: Switch.adaptive(
                value: isOnline,
                onChanged: onChanged,
                activeTrackColor: AppColors.success,
                activeThumbColor: AppColors.onPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
