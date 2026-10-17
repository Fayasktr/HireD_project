import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:flutter/material.dart';

/// Pill for one marked-unavailable date. Tapping it removes that date.
class SelectedDateChip extends StatelessWidget {
  const SelectedDateChip({
    super.key,
    required this.label,
    required this.onRemove,
  });

  final String label;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: AvailabilityStrings.removeDateLabel(label),
      child: Material(
        color: AppColors.chipBackground,
        borderRadius: BorderRadius.circular(AppDimensions.minTouchTarget),
        child: InkWell(
          onTap: onRemove,
          borderRadius: BorderRadius.circular(AppDimensions.minTouchTarget),
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minWidth: AppDimensions.minTouchTarget,
              minHeight: AppDimensions.minTouchTarget,
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space16,
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    label,
                    style: AppTextStyles.chipLabel(color: AppColors.chipText),
                  ),
                  const SizedBox(width: AppDimensions.space8),
                  const ExcludeSemantics(
                    child: Icon(
                      Icons.close,
                      size: AppDimensions.iconSm,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
