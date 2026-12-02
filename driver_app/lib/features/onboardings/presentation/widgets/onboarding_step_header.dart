import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:material_ui/material_ui.dart';

/// "Verification — Step n of N" row above [OnboardingStepProgress].
///
/// Prefer placing [OnboardingStepProgress] directly under the app bar (same as
/// vehicle / document screens). Use this header only when the label row is
/// needed inside scroll content.
class OnboardingStepHeader extends StatelessWidget {
  const OnboardingStepHeader({
    super.key,
    required this.currentStep,
    required this.totalSteps,
    this.showLabels = true,
  });

  final int currentStep;
  final int totalSteps;

  /// Hides the text row and shows only the progress bar.
  final bool showLabels;

  @override
  Widget build(BuildContext context) {
    final labelStyle = AppTextStyles.bodySmall(
      color: AppColors.onSurfaceVariant,
      fontWeight: FontWeight.w600,
    );

    return Column(
      children: [
        if (showLabels) ...[
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(OnboardingStrings.verificationLabel, style: labelStyle),
              Text(
                OnboardingStrings.stepLabel(currentStep, totalSteps),
                style: labelStyle,
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space8),
        ],
        OnboardingStepProgress(
          currentStep: currentStep,
          totalSteps: totalSteps,
          includeTopGap: false,
        ),
      ],
    );
  }
}
