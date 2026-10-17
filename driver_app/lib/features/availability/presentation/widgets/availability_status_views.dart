import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:flutter/material.dart';

/// Full-tab loading body. Phase 3 switches the screen into this state.
class AvailabilityLoadingView extends StatelessWidget {
  const AvailabilityLoadingView({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const CircularProgressIndicator(color: AppColors.primary),
          const SizedBox(height: AppDimensions.space16),
          Text(
            AvailabilityStrings.loading,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}

/// Full-tab error body with a retry button.
class AvailabilityErrorView extends StatelessWidget {
  const AvailabilityErrorView({
    super.key,
    required this.message,
    required this.onRetry,
  });

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              message,
              textAlign: TextAlign.center,
              style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
            ),
            const SizedBox(height: AppDimensions.space16),
            FilledButton(
              key: const Key('availability-retry'),
              onPressed: onRetry,
              style: FilledButton.styleFrom(
                minimumSize: const Size(
                  AppDimensions.minTouchTarget,
                  AppDimensions.minTouchTarget,
                ),
              ),
              child: const Text(AvailabilityStrings.retry),
            ),
          ],
        ),
      ),
    );
  }
}
