import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Continuous progress track keyed by discrete onboarding steps.
///
/// Prefer this over raw [StepProgressBar] so screens share the same
/// current/total semantics for completed vs remaining steps.
class OnboardingStepProgress extends StatelessWidget {
  const OnboardingStepProgress({
    super.key,
    required this.currentStep,
    required this.totalSteps,
    this.includeTopGap = true,
  });

  final int currentStep;
  final int totalSteps;

  /// Adds [AppDimensions.space8] above the track when placed under an app bar.
  final bool includeTopGap;

  double get _progress =>
      currentStep.clamp(1, totalSteps) / totalSteps;

  @override
  Widget build(BuildContext context) {
    final bar = StepProgressBar(progress: _progress);
    return Semantics(
      label: OnboardingStrings.stepLabel(currentStep, totalSteps),
      value: '$currentStep of $totalSteps',
      child: includeTopGap
          ? Padding(
              padding: const EdgeInsets.only(top: AppDimensions.space8),
              child: bar,
            )
          : bar,
    );
  }
}
