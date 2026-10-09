import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/kerala_district.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/district_dropdown_field.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_info_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_prefixed_field.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Scrollable form content for the operating location onboarding step.
class OperatingLocationBody extends StatelessWidget {
  const OperatingLocationBody({
    super.key,
    required this.district,
    required this.onDistrictTap,
    required this.pincodeController,
    required this.localityController,
    required this.onChanged,
  });

  final KeralaDistrict? district;
  final VoidCallback onDistrictTap;
  final TextEditingController pincodeController;
  final TextEditingController localityController;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space24,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.brandLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            ),
            child: SizedBox.square(
              dimension: AppDimensions.locationHeroSize,
              child: Center(child: SvgPicture.asset(AppAssets.mapPin)),
            ),
          ),
          const SizedBox(height: AppDimensions.space16),
          Text(
            OnboardingStrings.locationTitle,
            style: AppTextStyles.titleLarge(color: AppColors.textPrimary),
          ),
          const SizedBox(height: AppDimensions.space6),
          Text(
            OnboardingStrings.locationSubtitle,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space20),
          Text(
            OnboardingStrings.districtLabel,
            style: AppTextStyles.bodySmall(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          DistrictDropdownField(
            value: district,
            onTap: onDistrictTap,
          ),
          const SizedBox(height: AppDimensions.space16),
          Text(
            OnboardingStrings.pincodeLabel,
            style: AppTextStyles.bodySmall(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: pincodeController,
            hintText: OnboardingStrings.pincodeHint,
            prefixIcon: AppAssets.hash,
            keyboardType: TextInputType.number,
            textInputAction: TextInputAction.next,
            inputFormatters: [
              FilteringTextInputFormatter.digitsOnly,
              LengthLimitingTextInputFormatter(AppDimensions.pincodeLength),
            ],
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: AppDimensions.space6),
          Text(
            OnboardingStrings.pincodeHelper,
            style: AppTextStyles.bodySmall(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w500,
            ).copyWith(fontSize: 12, height: 18 / 12),
          ),
          const SizedBox(height: AppDimensions.space16),
          Text(
            OnboardingStrings.localityLabel,
            style: AppTextStyles.bodySmall(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: localityController,
            hintText: OnboardingStrings.localityHint,
            prefixIcon: AppAssets.pinSmall,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.done,
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: AppDimensions.space20),
          const OnboardingInfoCard(
            title: OnboardingStrings.locationWhyTitle,
            message: OnboardingStrings.locationWhyMessage,
          ),
        ],
      ),
    );
  }
}
