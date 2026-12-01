import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:material_ui/material_ui.dart';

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
              style: AppTextStyles.overline(color: AppColors.textMuted),
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
        ],
        AppSurfaceCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              for (var i = 0; i < items.length; i++) ...[
                if (i > 0)
                  const Divider(height: 1, color: AppColors.divider),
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
        item.destructive ? AppColors.errorText : AppColors.textPrimary;
    final iconBg =
        item.destructive ? AppColors.errorLight : AppColors.surfaceSelected;
    final iconColor =
        item.destructive ? AppColors.errorText : AppColors.primary;

    return InkWell(
      onTap: item.onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: AppDimensions.minTouchTarget),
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
                  child: Icon(
                    item.icon,
                    size: AppDimensions.iconSm,
                    color: iconColor,
                  ),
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
                    ? AppColors.errorText.withValues(alpha: 0.7)
                    : AppColors.textMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
