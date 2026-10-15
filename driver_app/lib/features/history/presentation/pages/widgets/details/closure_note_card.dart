import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:flutter/material.dart';

class ClosureNoteCard extends StatelessWidget {
  const ClosureNoteCard({
    super.key,
    required this.data,
  });

  final ClosureNoteViewData data;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: data.fill,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: data.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.6),
                  shape: BoxShape.circle,
                ),
                child: Icon(data.icon, size: 20, color: AppColors.textSecondary),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: Text(
                  data.title,
                  style: AppTextStyles.bodyLarge(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            data.body,
            style: AppTextStyles.bodySmall(
              color: AppColors.textSecondary,
              height: 18 / 13,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            data.caption,
            style: AppTextStyles.caption(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}
