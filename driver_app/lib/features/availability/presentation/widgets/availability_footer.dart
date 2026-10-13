import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:flutter/material.dart';

/// Selection summary with Discard and Save. Both actions stay tappable.
class AvailabilityFooter extends StatelessWidget {
  const AvailabilityFooter({
    super.key,
    required this.selectedCount,
    required this.hasUnsavedChanges,
    required this.onDiscard,
    required this.onSave,
  });

  final int selectedCount;
  final bool hasUnsavedChanges;
  final VoidCallback onDiscard;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    final statusLabel = hasUnsavedChanges
        ? AvailabilityStrings.notSavedYet
        : AvailabilityStrings.saved;

    return DecoratedBox(
      decoration: const BoxDecoration(
        color: AppColors.surfaceCard,
        border: Border(top: BorderSide(color: AppColors.borderSubtle)),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space12,
          vertical: AppDimensions.space8,
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    AvailabilityStrings.daysSelected(selectedCount),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.titleSmall(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space4),
                  Text(
                    statusLabel,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.caption(
                      color: hasUnsavedChanges
                          ? AppColors.textMuted
                          : AppColors.successText,
                    ),
                  ),
                ],
              ),
            ),
            TextButton(
              key: const Key('availability-discard'),
              onPressed: onDiscard,
              style: TextButton.styleFrom(
                foregroundColor: AppColors.textSecondary,
                minimumSize: const Size(
                  AppDimensions.minTouchTarget,
                  AppDimensions.minTouchTarget,
                ),
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space8,
                ),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                textStyle: AppTextStyles.buttonMedium(
                  color: AppColors.textSecondary,
                ),
              ),
              child: const Text(AvailabilityStrings.discard),
            ),
            const SizedBox(width: AppDimensions.space8),
            FilledButton(
              key: const Key('availability-save'),
              onPressed: onSave,
              style: FilledButton.styleFrom(
                minimumSize: const Size(
                  AppDimensions.minTouchTarget,
                  AppDimensions.minTouchTarget,
                ),
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space12,
                ),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              child: const Text(AvailabilityStrings.saveChanges),
            ),
          ],
        ),
      ),
    );
  }
}
