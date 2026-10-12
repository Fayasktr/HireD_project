import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:flutter/material.dart';

class TripInfoSection extends StatelessWidget {
  const TripInfoSection({super.key, required this.trip});

  final TripUiModel trip;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _InfoRow(label: 'Company', value: trip.company),
        const SizedBox(height: AppDimensions.space12),
        _InfoRow(
          label: 'Vehicle needed',
          value: trip.vehicleNeeded,
          leading: const Icon(
            Icons.directions_car_filled_outlined,
            size: 18,
            color: AppColors.primary,
          ),
        ),
        const SizedBox(height: AppDimensions.space12),
        _InfoRow(label: 'Scheduled', value: trip.scheduledLabel),
        if (trip.notes != null && trip.notes!.isNotEmpty) ...[
          const SizedBox(height: AppDimensions.space16),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(AppDimensions.space12),
            decoration: BoxDecoration(
              color: AppColors.brandLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(
                      Icons.info_outline_rounded,
                      size: 16,
                      color: AppColors.primary,
                    ),
                    const SizedBox(width: AppDimensions.space6),
                    Text(
                      'NOTES',
                      style: AppTextStyles.overline(color: AppColors.primary),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.space6),
                Text(
                  trip.notes!,
                  style: AppTextStyles.bodySmall(color: AppColors.textPrimary),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.label,
    required this.value,
    this.leading,
  });

  final String label;
  final String value;
  final Widget? leading;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 120,
          child: Text(
            label,
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
        ),
        if (leading != null) ...[
          leading!,
          const SizedBox(width: AppDimensions.space6),
        ],
        Expanded(
          child: Text(
            value,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}
