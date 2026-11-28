import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Toggles whether current address matches permanent address.
class SameAddressCheckboxCard extends StatelessWidget {
  const SameAddressCheckboxCard({
    super.key,
    required this.value,
    required this.onChanged,
  });

  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(AppDimensions.radiusXl);

    return Semantics(
      checked: value,
      label: OnboardingStrings.sameAsPermanentLabel,
      child: Material(
        color: AppColors.surfaceCard,
        shape: RoundedRectangleBorder(
          borderRadius: radius,
          side: const BorderSide(color: AppColors.borderDefault),
        ),
        child: InkWell(
          onTap: () => onChanged(!value),
          borderRadius: radius,
          child: Padding(
            padding: const EdgeInsets.all(AppDimensions.space16),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: AppDimensions.space2),
                  child: _CheckboxBox(checked: value),
                ),
                const SizedBox(width: AppDimensions.space12),
                Expanded(
                  child: Text(
                    OnboardingStrings.sameAsPermanentLabel,
                    style: AppTextStyles.bodyMedium(
                      color: AppColors.onSurface,
                      fontWeight: FontWeight.w400,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _CheckboxBox extends StatelessWidget {
  const _CheckboxBox({required this.checked});

  final bool checked;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: checked ? AppColors.primary : AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.checkboxRadius),
        border: Border.all(
          color: checked ? AppColors.primary : AppColors.textMuted,
        ),
      ),
      child: SizedBox.square(
        dimension: AppDimensions.checkboxSize,
        child: checked
            ? Center(child: SvgPicture.asset(AppAssets.check))
            : null,
      ),
    );
  }
}
