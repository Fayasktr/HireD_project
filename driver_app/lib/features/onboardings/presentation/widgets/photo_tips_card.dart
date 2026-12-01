import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/shared/widgets/check_badge.dart';
import 'package:material_ui/material_ui.dart';

/// Checklist of tips for taking a readable document photo.
class PhotoTipsCard extends StatelessWidget {
  const PhotoTipsCard({super.key, required this.tips});

  final List<String> tips;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              OnboardingStrings.photoTipsTitle,
              style: AppTextStyles.bodyMedium(
                color: AppColors.onSurface,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: AppDimensions.space12),
            for (var i = 0; i < tips.length; i++) ...[
              if (i > 0) const SizedBox(height: AppDimensions.space10),
              _TipRow(text: tips[i]),
            ],
          ],
        ),
      ),
    );
  }
}

class _TipRow extends StatelessWidget {
  const _TipRow({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const CheckBadge(),
        const SizedBox(width: AppDimensions.space10),
        Expanded(
          child: Text(
            text,
            style: AppTextStyles.bodySmall(color: AppColors.onSurfaceVariant),
          ),
        ),
      ],
    );
  }
}
