import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/navigation/cancel_onboarding.dart';
import 'package:flutter/material.dart';

/// App bar used by early onboarding steps: back, cancel, and "Step n of N".
class OnboardingStepAppBar extends StatelessWidget
    implements PreferredSizeWidget {
  const OnboardingStepAppBar({
    super.key,
    required this.currentStep,
    required this.totalSteps,
  });

  final int currentStep;
  final int totalSteps;

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight);

  @override
  Widget build(BuildContext context) {
    return AppBar(
      backgroundColor: AppColors.scaffoldBackground,
      leading: IconButton(
        onPressed: () => Navigator.maybePop(context),
        icon: const Icon(
          Icons.arrow_back_ios_new_rounded,
          size: AppDimensions.iconSm,
          color: AppColors.textPrimary,
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => confirmCancelOnboarding(context),
          child: Text(
            OnboardingStrings.cancelLabel,
            style: AppTextStyles.bodySmall(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.only(right: AppDimensions.screenPaddingH),
          child: Center(
            child: Text(
              OnboardingStrings.stepLabel(currentStep, totalSteps),
              style: AppTextStyles.bodySmall(
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
