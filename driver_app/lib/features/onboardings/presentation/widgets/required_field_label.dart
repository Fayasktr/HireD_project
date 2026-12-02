import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Field label with an optional required asterisk or "(optional)" suffix.
class RequiredFieldLabel extends StatelessWidget {
  const RequiredFieldLabel({
    super.key,
    required this.label,
    this.isRequired = false,
    this.isOptional = false,
  });

  final String label;
  final bool isRequired;
  final bool isOptional;

  @override
  Widget build(BuildContext context) {
    final baseStyle = AppTextStyles.bodySmall(
      color: AppColors.textSecondary,
      fontWeight: FontWeight.w500,
    );

    return Row(
      children: [
        Text(label, style: baseStyle),
        if (isRequired) ...[
          const SizedBox(width: AppDimensions.space4),
          Text(
            '*',
            style: baseStyle.copyWith(
              color: AppColors.error,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
        if (isOptional) ...[
          const SizedBox(width: AppDimensions.space6),
          Text(
            OnboardingStrings.optionalLabel,
            style: baseStyle.copyWith(color: AppColors.textMuted),
          ),
        ],
      ],
    );
  }
}
