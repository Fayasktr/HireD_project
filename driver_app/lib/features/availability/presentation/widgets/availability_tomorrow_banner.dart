import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_surface_card.dart';
import 'package:flutter/material.dart';

/// Tomorrow check-in CTA or compact status chip on the Availability tab.
class AvailabilityTomorrowBanner extends StatelessWidget {
  const AvailabilityTomorrowBanner({
    super.key,
    required this.tomorrow,
    required this.onYes,
    required this.onNo,
    this.isSubmitting = false,
  });

  final TomorrowAvailability? tomorrow;
  final VoidCallback onYes;
  final VoidCallback onNo;
  final bool isSubmitting;

  @override
  Widget build(BuildContext context) {
    final status = tomorrow?.status;
    if (status == null) return const SizedBox.shrink();

    if (status == TomorrowAvailabilityStatus.notMarked) {
      return AvailabilitySurfaceCard(
        child: Padding(
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                AvailabilityStrings.tomorrowCtaTitle,
                style: AppTextStyles.titleSmall(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: AppDimensions.space4),
              Text(
                AvailabilityStrings.promptForDate(tomorrow!.forDate),
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              ),
              const SizedBox(height: AppDimensions.space4),
              Text(
                AvailabilityStrings.tomorrowCtaSubtitle,
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              ),
              const SizedBox(height: AppDimensions.space12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: isSubmitting ? null : onNo,
                      child: const Text(AvailabilityStrings.promptNo),
                    ),
                  ),
                  const SizedBox(width: AppDimensions.space12),
                  Expanded(
                    child: FilledButton(
                      onPressed: isSubmitting ? null : onYes,
                      child: const Text(AvailabilityStrings.promptYes),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    }

    final label = switch (status) {
      TomorrowAvailabilityStatus.yes => AvailabilityStrings.tomorrowStatusYes,
      TomorrowAvailabilityStatus.leavePending =>
        AvailabilityStrings.tomorrowStatusPending,
      TomorrowAvailabilityStatus.unavailable =>
        AvailabilityStrings.tomorrowStatusUnavailable,
      TomorrowAvailabilityStatus.notMarked => '',
    };

    return AvailabilitySurfaceCard(
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Text(
          label,
          style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
        ),
      ),
    );
  }
}
