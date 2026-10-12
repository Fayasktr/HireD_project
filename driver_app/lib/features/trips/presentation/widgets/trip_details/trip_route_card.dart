import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:flutter/material.dart';

class TripRouteCard extends StatelessWidget {
  const TripRouteCard({super.key, required this.trip});

  final TripUiModel trip;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _StopRow(
            color: AppColors.success,
            label: trip.pickupLabel,
            address: trip.pickupAddress,
            isPin: false,
          ),
          const Padding(
            padding: EdgeInsets.only(left: 5, top: 2, bottom: 2),
            child: SizedBox(
              height: 16,
              child: VerticalDivider(
                width: 2,
                thickness: 1,
                color: AppColors.borderStrong,
              ),
            ),
          ),
          _StopRow(
            color: AppColors.primary,
            label: trip.dropLabel,
            address: trip.dropAddress,
            isPin: true,
          ),
          const SizedBox(height: AppDimensions.space12),
          Row(
            children: [
              _MetaPill(
                icon: Icons.directions_car_outlined,
                label: '${trip.distanceKm.toStringAsFixed(0)} km',
              ),
              const SizedBox(width: AppDimensions.space8),
              _MetaPill(
                icon: Icons.timer_outlined,
                label: 'ETA ${trip.etaMinutes} min',
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _StopRow extends StatelessWidget {
  const _StopRow({
    required this.color,
    required this.label,
    required this.address,
    required this.isPin,
  });

  final Color color;
  final String label;
  final String address;
  final bool isPin;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Icon(
            isPin ? Icons.location_on : Icons.circle,
            size: isPin ? 16 : 12,
            color: color,
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: AppTextStyles.overline(color: AppColors.textMuted),
              ),
              const SizedBox(height: 2),
              Text(
                address,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _MetaPill extends StatelessWidget {
  const _MetaPill({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space8,
        vertical: AppDimensions.space4,
      ),
      decoration: BoxDecoration(
        color: AppColors.brandLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: AppColors.primary),
          const SizedBox(width: AppDimensions.space4),
          Text(
            label,
            style: AppTextStyles.caption(
              color: AppColors.primaryDark,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
