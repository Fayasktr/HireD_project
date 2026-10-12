import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:flutter/material.dart';

class TripStatusBadge extends StatelessWidget {
  const TripStatusBadge({super.key, required this.status});

  final TripUiStatus status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, label) = switch (status) {
      TripUiStatus.assigned || TripUiStatus.assignedStartLocked => (
          AppColors.warningLight,
          AppColors.warningText,
          'ASSIGNED',
        ),
      TripUiStatus.ongoing || TripUiStatus.ongoingExpensesLogged => (
          AppColors.infoLight,
          AppColors.infoText,
          'ONGOING',
        ),
      TripUiStatus.closePending => (
          AppColors.warningLight,
          AppColors.warningText,
          'PENDING',
        ),
      TripUiStatus.closed => (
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
