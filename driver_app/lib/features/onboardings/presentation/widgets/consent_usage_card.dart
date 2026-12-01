import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Explains how HireD uses the documents the driver is sharing.
class ConsentUsageCard extends StatelessWidget {
  const ConsentUsageCard({super.key});

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.brandLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              OnboardingStrings.usageTitle,
              style: AppTextStyles.bodyMedium(
                color: AppColors.brandAubergine,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: AppDimensions.space12),
            for (var i = 0; i < OnboardingStrings.usageItems.length; i++) ...[
              if (i > 0) const SizedBox(height: AppDimensions.space10),
              _UsageItem(text: OnboardingStrings.usageItems[i]),
            ],
          ],
        ),
      ),
    );
  }
}

class _UsageItem extends StatelessWidget {
  const _UsageItem({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: AppDimensions.space4),
          child: SvgPicture.asset(AppAssets.checkSmall),
        ),
        const SizedBox(width: AppDimensions.space10),
        Expanded(
          child: Text(
            text,
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
        ),
      ],
    );
  }
}
