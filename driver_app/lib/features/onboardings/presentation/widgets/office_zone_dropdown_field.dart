import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Tappable office-city field that opens [OfficeZonePickerSheet].
class OfficeZoneDropdownField extends StatelessWidget {
  const OfficeZoneDropdownField({
    super.key,
    required this.value,
    required this.onTap,
  });

  final HiredOfficeZone? value;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final hasValue = value != null;
    final label =
        hasValue ? value!.name : OnboardingStrings.officeZoneHint;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: Ink(
          height: AppDimensions.inputHeight,
          decoration: BoxDecoration(
            color: AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            border: Border.all(color: AppColors.borderDefault),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space12,
            ),
            child: Row(
              children: [
                SizedBox.square(
                  dimension: AppDimensions.iconSm,
                  child: SvgPicture.asset(
                    AppAssets.district,
                    fit: BoxFit.contain,
                  ),
                ),
                const SizedBox(width: AppDimensions.space12),
                Expanded(
                  child: Text(
                    label,
                    style: AppTextStyles.bodyLarge(
                      color: hasValue
                          ? AppColors.textPrimary
                          : AppColors.textMuted,
                    ),
                  ),
                ),
                SizedBox.square(
                  dimension: AppDimensions.iconSm,
                  child: SvgPicture.asset(
                    AppAssets.chevronDown,
                    fit: BoxFit.contain,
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
