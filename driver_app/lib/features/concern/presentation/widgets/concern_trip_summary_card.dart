import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter/material.dart';

/// Compact trip context shown at the top of concern forms.
class ConcernTripSummaryCard extends StatelessWidget {
  const ConcernTripSummaryCard({super.key, required this.trip});

  final Trip trip;

  @override
  Widget build(BuildContext context) {
    final (badgeBg, badgeFg, badgeLabel) = switch (trip.status) {
      TripStatus.assigned => (
        AppColors.warningLight,
        AppColors.warningText,
        'ASSIGNED',
      ),
      TripStatus.ongoing => (
        AppColors.infoLight,
        AppColors.infoText,
        'ONGOING',
      ),
      TripStatus.closed => (
        AppColors.successLight,
        AppColors.successText,
        'CLOSED',
      ),
    };

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.brandLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Trip #${trip.code}',
                  style: AppTextStyles.titleSmall(fontWeight: FontWeight.w700),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space8,
                  vertical: AppDimensions.space4,
                ),
                decoration: BoxDecoration(
                  color: badgeBg,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                ),
                child: Text(
                  badgeLabel,
                  style: AppTextStyles.statusBadge(color: badgeFg),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space8),
          Row(
            children: [
              const Icon(
                Icons.alt_route_rounded,
                size: 16,
                color: AppColors.primary,
              ),
              const SizedBox(width: AppDimensions.space6),
              Expanded(
                child: Text(
                  trip.routeShortLabel ??
                      '${trip.pickupAddress} → ${trip.dropAddress}',
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
            ],
          ),
          if (trip.scheduledLabel.isNotEmpty) ...[
            const SizedBox(height: AppDimensions.space6),
            Row(
              children: [
                const Icon(
                  Icons.schedule_rounded,
                  size: 16,
                  color: AppColors.textSecondary,
                ),
                const SizedBox(width: AppDimensions.space6),
                Expanded(
                  child: Text(
                    trip.scheduledLabel,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
