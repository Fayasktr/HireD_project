import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:material_ui/material_ui.dart';

/// Compact period pill used in the trip history header (e.g. "This month").
///
/// [expanded] flips the chevron while the period sheet is open.
class HistoryPeriodSelector extends StatelessWidget {
  const HistoryPeriodSelector({
    super.key,
    required this.label,
    this.onTap,
    this.expanded = false,
  });

  final String label;
  final VoidCallback? onTap;
  final bool expanded;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(AppDimensions.radiusXl);

    return PressScale(
      pressedScale: 0.96,
      child: Material(
        color: AppColors.surfaceCard,
        borderRadius: radius,
        child: InkWell(
          onTap: onTap == null
              ? null
              : () {
                  AppMotion.tap();
                  onTap!();
                },
          borderRadius: radius,
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space12,
              vertical: AppDimensions.space8,
            ),
            decoration: BoxDecoration(
              borderRadius: radius,
              border: Border.all(
                color: expanded
                    ? AppColors.borderBrand
                    : AppColors.borderDefault,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                AnimatedSwitcher(
                  duration: AppMotion.fast,
                  transitionBuilder: (child, animation) => FadeTransition(
                    opacity: animation,
                    child: child,
                  ),
                  child: Text(
                    label,
                    key: ValueKey(label),
                    style:
                        AppTextStyles.chipLabel(color: AppColors.textPrimary),
                  ),
                ),
                const SizedBox(width: AppDimensions.space4),
                AnimatedRotation(
                  turns: expanded ? 0.5 : 0,
                  duration: AppMotion.base,
                  curve: Curves.easeOutCubic,
                  child: const Icon(
                    Icons.keyboard_arrow_down_rounded,
                    size: AppDimensions.iconSm,
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
