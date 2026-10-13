import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

class PayoutCard extends StatelessWidget {
  const PayoutCard({super.key, required this.amount, this.newBalance});

  final double amount;
  final double? newBalance;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space20),
      decoration: BoxDecoration(
        color: AppColors.brandLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Column(
        children: [
          Text(
            TripsStrings.yourPayout,
            style: AppTextStyles.bodyMedium(color: AppColors.primary),
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            '₹${amount.toStringAsFixed(0)}',
            style: AppTextStyles.displayMedium(color: AppColors.primaryDark),
          ),
          const SizedBox(height: AppDimensions.space8),
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space8,
              vertical: AppDimensions.space4,
            ),
            decoration: BoxDecoration(
              color: AppColors.successLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.circle, size: 8, color: AppColors.success),
                const SizedBox(width: AppDimensions.space6),
                Text(
                  TripsStrings.addedToWallet,
                  style: AppTextStyles.caption(
                    color: AppColors.successText,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          if (newBalance != null) ...[
            const SizedBox(height: AppDimensions.space12),
            Text(
              'New balance ₹${newBalance!.toStringAsFixed(0)}',
              style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
            ),
          ],
        ],
      ),
    );
  }
}
