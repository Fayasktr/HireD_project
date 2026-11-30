import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

/// Thin onboarding progress track with a primary fill for [progress] (0–1).
class StepProgressBar extends StatelessWidget {
  const StepProgressBar({
    super.key,
    required this.progress,
  });

  final double progress;

  @override
  Widget build(BuildContext context) {
    final clamped = progress.clamp(0.0, 1.0);

    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.screenPaddingH,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AppDimensions.progressBarRadius),
        child: SizedBox(
          height: AppDimensions.progressBarHeight,
          child: Stack(
            fit: StackFit.expand,
            children: [
              const ColoredBox(color: AppColors.borderDefault),
              FractionallySizedBox(
                alignment: Alignment.centerLeft,
                widthFactor: clamped,
                child: const ColoredBox(color: AppColors.primary),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
