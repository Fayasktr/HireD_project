import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Icon + label + value row for Personal Info account details.
///
/// When [onTap] is set, shows a chevron and acts as a navigation row.
/// Optional [trailing] replaces the chevron (e.g. Verify button).
class PersonalInfoDetailRow extends StatelessWidget {
  const PersonalInfoDetailRow({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
    this.showDivider = true,
    this.onTap,
    this.trailing,
    this.subtitle,
  });

  final IconData icon;
  final String label;
  final String? value;
  final bool showDivider;
  final VoidCallback? onTap;
  final Widget? trailing;
  final Widget? subtitle;

  @override
  Widget build(BuildContext context) {
    final display = (value == null || value!.trim().isEmpty)
        ? ProfileStrings.notProvided
        : value!.trim();

    final row = Padding(
      padding: const EdgeInsets.symmetric(vertical: AppDimensions.space12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.brandLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: SizedBox.square(
              dimension: 40,
              child: Icon(icon, size: 20, color: AppColors.primary),
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: AppTextStyles.caption(
                    color: AppColors.textMuted,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: AppDimensions.space2),
                Text(
                  display,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: AppDimensions.space6),
                  subtitle!,
                ],
              ],
            ),
          ),
          if (trailing != null)
            trailing!
          else if (onTap != null)
            Icon(
              Icons.chevron_right_rounded,
              size: AppDimensions.iconSm,
              color: AppColors.textMuted,
            ),
        ],
      ),
    );

    return Column(
      children: [
        if (onTap != null && trailing == null)
          InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            child: row,
          )
        else
          row,
        if (showDivider)
          const Divider(height: 1, color: AppColors.divider),
      ],
    );
  }
}
