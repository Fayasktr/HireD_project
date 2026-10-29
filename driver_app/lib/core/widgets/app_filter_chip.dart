import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:flutter/material.dart';

/// Selectable pill used by every filter row.
///
/// Cross-fades fill, border and text colour when [selected] changes, scales
/// slightly on press and ticks the haptic. An optional [count] bubble shows
/// how many items sit behind the filter (hidden when null or zero).
class AppFilterChip extends StatelessWidget {
  const AppFilterChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
    this.count,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final int? count;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(AppDimensions.radiusXl);
    final showCount = count != null && count! > 0;

    return Semantics(
      button: true,
      selected: selected,
      label: showCount ? '$label, $count' : label,
      excludeSemantics: true,
      child: PressScale(
        pressedScale: 0.95,
        child: AnimatedContainer(
          duration: AppMotion.base,
          curve: Curves.easeOutCubic,
          decoration: BoxDecoration(
            color: selected
                ? AppColors.chipSelectedBackground
                : AppColors.surfaceCard,
            borderRadius: radius,
            border: Border.all(
              color: selected
                  ? AppColors.chipSelectedBackground
                  : AppColors.borderDefault,
            ),
          ),
          child: Material(
            type: MaterialType.transparency,
            child: InkWell(
              borderRadius: radius,
              onTap: () {
                if (!selected) AppMotion.tap();
                onTap();
              },
              child: Container(
                constraints: const BoxConstraints(minHeight: 36),
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space16,
                  vertical: AppDimensions.space6,
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    AnimatedDefaultTextStyle(
                      duration: AppMotion.base,
                      style: AppTextStyles.chipLabel(
                        color: selected
                            ? AppColors.chipSelectedText
                            : AppColors.textPrimary,
                      ),
                      child: Text(label),
                    ),
                    AnimatedSize(
                      duration: AppMotion.base,
                      curve: Curves.easeOutCubic,
                      alignment: Alignment.centerLeft,
                      child: showCount
                          ? Padding(
                              padding: const EdgeInsets.only(
                                left: AppDimensions.space8,
                              ),
                              child: _CountBubble(
                                count: count!,
                                selected: selected,
                              ),
                            )
                          : const SizedBox.shrink(),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _CountBubble extends StatelessWidget {
  const _CountBubble({required this.count, required this.selected});

  final int count;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    return AnimatedContainer(
      duration: AppMotion.base,
      curve: Curves.easeOutCubic,
      constraints: const BoxConstraints(minWidth: 20),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
      decoration: BoxDecoration(
        color: selected
            ? AppColors.onPrimary.withValues(alpha: 0.22)
            : AppColors.brandLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Text(
        '$count',
        textAlign: TextAlign.center,
        style: AppTextStyles.caption(
          color: selected ? AppColors.onPrimary : AppColors.primary,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
