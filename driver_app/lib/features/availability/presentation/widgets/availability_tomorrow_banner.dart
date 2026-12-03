import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_surface_card.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';
import 'package:fpdart/fpdart.dart';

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
    final bool isToday = tomorrow!.forDate.eqvDay(DateTime.now());
    if (status == null) return const SizedBox.shrink();

    if (status == TomorrowAvailabilityStatus.notMarked) {
      return AvailabilitySurfaceCard(
        child: Padding(
          padding: const EdgeInsets.all(AppDimensions.cardPadding),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                AvailabilityStrings.tomorrowCtaTitle(isToday),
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
                AvailabilityStrings.tomorrowCtaSubtitle(isToday),
                style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
              ),
              const SizedBox(height: AppDimensions.space16),
              Row(
                children: [
                  Expanded(
                    child: AppButton(
                      label: AvailabilityStrings.promptNo,
                      variant: AppButtonVariant.secondary,
                      compact: true,
                      enabled: !isSubmitting,
                      onPressed: onNo,
                    ),
                  ),
                  const SizedBox(width: AppDimensions.space12),
                  Expanded(
                    child: AppButton(
                      label: AvailabilityStrings.promptYes,
                      compact: true,
                      isLoading: isSubmitting,
                      enabled: !isSubmitting,
                      onPressed: onYes,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    }

    final (label, tone, icon) = switch (status) {
      TomorrowAvailabilityStatus.yes => (
          AvailabilityStrings.tomorrowStatusYes(isToday),
          AppStatusTone.success,
          Icons.check_circle_outline_rounded,
        ),
      TomorrowAvailabilityStatus.leavePending => (
          AvailabilityStrings.tomorrowStatusPending(isToday),
          AppStatusTone.warning,
          Icons.hourglass_top_rounded,
        ),
      TomorrowAvailabilityStatus.unavailable => (
          AvailabilityStrings.tomorrowStatusUnavailable(isToday),
          AppStatusTone.error,
          Icons.event_busy_outlined,
        ),
      TomorrowAvailabilityStatus.notMarked => (
          '',
          AppStatusTone.neutral,
          Icons.help_outline_rounded,
        ),
    };

    return AvailabilitySurfaceCard(
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.cardPadding),
        child: Row(
          children: [
            Icon(icon, size: AppDimensions.iconSm, color: AppColors.textSecondary),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: Text(
                label,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
            AppStatusBadge(label: _shortLabel(status), tone: tone, icon: icon),
          ],
        ),
      ),
    );
  }

  String _shortLabel(TomorrowAvailabilityStatus status) {
    return switch (status) {
      TomorrowAvailabilityStatus.yes => AvailabilityStrings.available,
      TomorrowAvailabilityStatus.leavePending => AvailabilityStrings.leavePending,
      TomorrowAvailabilityStatus.unavailable => AvailabilityStrings.unavailable,
      TomorrowAvailabilityStatus.notMarked => '',
    };
  }
}
