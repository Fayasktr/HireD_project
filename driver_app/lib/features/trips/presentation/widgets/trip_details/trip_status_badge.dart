import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter/material.dart';

class TripStatusBadge extends StatelessWidget {
  const TripStatusBadge({super.key, required this.status});

  final TripStatus status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, label) = switch (status) {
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
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space8,
        vertical: AppDimensions.space4,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Text(label, style: AppTextStyles.statusBadge(color: fg)),
    );
  }
}
