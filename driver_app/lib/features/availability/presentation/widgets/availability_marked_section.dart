import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_surface_card.dart';
import 'package:driver_app/features/availability/presentation/widgets/selected_date_chip.dart';
import 'package:flutter/material.dart';

/// List of dates currently marked unavailable, each removable from its chip.
class AvailabilityMarkedSection extends StatelessWidget {
  const AvailabilityMarkedSection({
    super.key,
    required this.dates,
    required this.onRemove,
  });

  final List<DateTime> dates;
  final ValueChanged<DateTime> onRemove;

  @override
  Widget build(BuildContext context) {
    return AvailabilitySurfaceCard(
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              AvailabilityStrings.markedUnavailableTitle(dates.length),
              style: AppTextStyles.titleSmall(
                color: AppColors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: AppDimensions.space12),
            if (dates.isEmpty)
              Text(
                AvailabilityStrings.markedEmpty,
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              )
            else
              Wrap(
                spacing: AppDimensions.space8,
                runSpacing: AppDimensions.space8,
                children: [
                  for (final date in dates)
                    SelectedDateChip(
                      key: ValueKey<DateTime>(date),
                      label: AvailabilityStrings.chipLabel(date),
                      onRemove: () => onRemove(date),
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}
