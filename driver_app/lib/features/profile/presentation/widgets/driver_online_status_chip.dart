import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Compact Online / Offline presence pill for Profile (and other hubs).
class DriverOnlineStatusChip extends StatelessWidget {
  const DriverOnlineStatusChip({
    super.key,
    required this.isOnline,
  });

  final bool isOnline;

  @override
  Widget build(BuildContext context) {
    final bg = isOnline ? AppColors.successLight : AppColors.surfaceContainerLow;
    final fg = isOnline ? AppColors.successText : AppColors.textMuted;
    final label =
        isOnline ? ProfileStrings.onlineBadge : ProfileStrings.offlineBadge;

    return Semantics(
      label: label,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
          border: isOnline
              ? null
              : Border.all(color: AppColors.borderDefault),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space12,
            vertical: AppDimensions.space4,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.circle, size: 6, color: fg),
              const SizedBox(width: AppDimensions.space4),
              Text(
                label,
                style: AppTextStyles.caption(
                  color: fg,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
