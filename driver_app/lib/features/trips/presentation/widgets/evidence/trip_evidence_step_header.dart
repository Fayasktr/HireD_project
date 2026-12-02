import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Step label + thin progress track for start/close evidence wizards.
class TripEvidenceStepHeader extends StatelessWidget {
  const TripEvidenceStepHeader({
    super.key,
    required this.stepIndex,
    required this.stepCount,
    required this.progress,
    this.caption,
  });

  final int stepIndex;
  final int stepCount;
  final double progress;
  final String? caption;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Step $stepIndex of $stepCount',
          style: AppTextStyles.overline(color: AppColors.textMuted),
        ),
        if (caption != null && caption!.trim().isNotEmpty) ...[
          const SizedBox(height: AppDimensions.space4),
          Text(
            caption!,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
        const SizedBox(height: AppDimensions.space12),
        StepProgressBar(progress: progress),
        const SizedBox(height: AppDimensions.space24),
      ],
    );
  }
}