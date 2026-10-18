import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:flutter/material.dart';

class ProfileMenuItem {
  const ProfileMenuItem({
    required this.icon,
    required this.label,
    required this.onTap,
    this.trailing,
    this.destructive = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final String? trailing;
  final bool destructive;
}

/// Grouped settings rows with optional section title.
class ProfileMenuSection extends StatelessWidget {
  const ProfileMenuSection({
    super.key,
    required this.items,
    this.title,
  });

  final String? title;
  final List<ProfileMenuItem> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (title != null) ...[
          Padding(
            padding: const EdgeInsets.only(left: AppDimensions.space4),
            child: Text(
              title!,
              style: AppTextStyles.bodySmall(
                color: AppColors.textMuted,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
        ],
        DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            border: Border.all(color: AppColors.borderDefault),
          ),
          child: Column(
            children: [
              for (var i = 0; i < items.length; i++) ...[
                if (i > 0)
                  const Divider(height: 1, color: AppColors.borderDefault),
                _MenuRow(item: items[i]),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _MenuRow extends StatelessWidget {
  const _MenuRow({required this.item});

  final ProfileMenuItem item;

  @override
  Widget build(BuildContext context) {
    final accent =
        item.destructive ? AppColors.error : AppColors.textPrimary;
    final iconBg =
        item.destructive ? AppColors.errorLight : AppColors.brandLight;
    final iconColor =
        item.destructive ? AppColors.error : AppColors.primary;

    return InkWell(
      onTap: item.onTap,
      borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space16,
          vertical: AppDimensions.space12,
        ),
        child: Row(
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                color: iconBg,
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              ),
              child: SizedBox.square(
                dimension: 40,
                child: Icon(item.icon, size: 20, color: iconColor),
              ),
            ),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: Text(
                item.label,
                style: AppTextStyles.bodyLarge(
                  color: accent,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
            if (item.trailing != null)
              Padding(
                padding: const EdgeInsets.only(right: AppDimensions.space8),
                child: Text(
                  item.trailing!,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textMuted,
                  ),
                ),
              ),
            Icon(
              Icons.chevron_right_rounded,
              size: AppDimensions.iconSm,
              color: item.destructive
                  ? AppColors.error.withValues(alpha: 0.7)
                  : AppColors.textMuted,
            ),
          ],
        ),
      ),
    );
  }
}
