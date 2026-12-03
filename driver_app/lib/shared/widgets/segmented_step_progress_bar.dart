import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

/// Progress track split into [totalSteps] pills, the first [currentStep] filled.
class SegmentedStepProgressBar extends StatelessWidget {
  const SegmentedStepProgressBar({
    super.key,
    required this.currentStep,
    required this.totalSteps,
  });

  final int currentStep;
  final int totalSteps;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Step $currentStep of $totalSteps',
      child: Row(
        children: [
          for (var step = 1; step <= totalSteps; step++) ...[
            if (step > 1) const SizedBox(width: AppDimensions.segmentGap),
            Expanded(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: step <= currentStep
                      ? AppColors.primary
                      : AppColors.surfaceContainer,
                  borderRadius: BorderRadius.circular(
                    AppDimensions.progressBarRadius,
                  ),
                ),
                child: const SizedBox(height: AppDimensions.progressBarHeight),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
