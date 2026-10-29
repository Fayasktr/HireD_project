import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_status_badge.dart';
import 'package:flutter/material.dart';

/// Trip code + status on the first line, schedule and company beneath.
class TripDetailsHeader extends StatelessWidget {
  const TripDetailsHeader({super.key, required this.trip});

  final Trip trip;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                TripsStrings.tripCodeLabel(trip.code),
                style: AppTextStyles.titleLarge(),
              ),
            ),
            const SizedBox(width: AppDimensions.space12),
            TripStatusBadge(status: trip.status),
          ],
        ),
        const SizedBox(height: AppDimensions.space8),
        Row(
          children: [
            const Icon(
              Icons.schedule_rounded,
              size: AppDimensions.iconSm,
              color: AppColors.primary,
            ),
            const SizedBox(width: AppDimensions.space6),
            Expanded(
              child: Text(
                '${trip.scheduledLabel} · ${trip.company}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textSecondary,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
