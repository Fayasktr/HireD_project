import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/outcome_badge.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:flutter/material.dart';

class TripHeaderCard extends StatelessWidget {
  const TripHeaderCard({
    super.key,
    required this.data,
  });

  final TripHeaderViewData data;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: data.semanticLabel,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(AppDimensions.space16),
        decoration: BoxDecoration(
          color: AppColors.surfaceCard,
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          border: Border.all(color: AppColors.borderDefault),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    data.tripCodeLabel,
                    style: AppTextStyles.titleMedium(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(width: AppDimensions.space8),
                OutcomeBadge(presentation: data.outcome),
              ],
            ),
            const SizedBox(height: AppDimensions.space6),
            Row(
              children: [
                const Icon(
                  Icons.calendar_today_outlined,
                  size: 16,
                  color: AppColors.textSecondary,
                ),
                const SizedBox(width: AppDimensions.space8),
                Expanded(
                  child: Text(
                    data.scheduleLabel,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                      fontWeight: FontWeight.w500,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
