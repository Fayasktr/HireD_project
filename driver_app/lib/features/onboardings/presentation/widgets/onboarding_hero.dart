import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Icon badge, title and subtitle that open every onboarding screen.
class OnboardingHero extends StatelessWidget {
  const OnboardingHero({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  /// Asset path of the SVG shown in the badge.
  final String icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.primaryFixed,
            borderRadius: BorderRadius.circular(AppDimensions.iconBadgeRadius),
          ),
          child: SizedBox.square(
            dimension: AppDimensions.iconBadgeSize,
            child: Center(child: SvgPicture.asset(icon)),
          ),
        ),
        const SizedBox(height: AppDimensions.space16),
        Text(
          title,
          style: AppTextStyles.titleLarge(color: AppColors.onSurface),
        ),
        const SizedBox(height: AppDimensions.space6),
        Text(
          subtitle,
          style: AppTextStyles.bodyMedium(color: AppColors.onSurfaceVariant),
        ),
      ],
    );
  }
}
