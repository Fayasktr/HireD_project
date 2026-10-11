import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_info_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_prefixed_field.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/required_field_label.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/vehicle_type_grid.dart';
import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Scrollable form content for the vehicle details onboarding step.
class VehicleDetailsBody extends StatelessWidget {
  const VehicleDetailsBody({
    super.key,
    required this.selectedType,
    required this.onTypeSelected,
    required this.numberController,
    required this.modelController,
    required this.onChanged,
  });

  final VehicleType? selectedType;
  final ValueChanged<VehicleType> onTypeSelected;
  final TextEditingController numberController;
  final TextEditingController modelController;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space20,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            OnboardingStrings.vehicleTitle,
            style: AppTextStyles.titleLarge(color: AppColors.textPrimary),
          ),
          const SizedBox(height: AppDimensions.space6),
          Text(
            OnboardingStrings.vehicleSubtitle,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space20),
          const RequiredFieldLabel(
            label: OnboardingStrings.vehicleTypeLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          VehicleTypeGrid(
            selected: selectedType,
            onSelected: onTypeSelected,
          ),
          const SizedBox(height: AppDimensions.space20),
          const RequiredFieldLabel(
            label: OnboardingStrings.vehicleNumberLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: numberController,
            hintText: OnboardingStrings.vehicleNumberHint,
            prefixIcon: AppAssets.vehiclePlate,
            textCapitalization: TextCapitalization.characters,
            textInputAction: TextInputAction.next,
            inputFormatters: [
              FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9\-]')),
              LengthLimitingTextInputFormatter(14),
              _UpperCaseFormatter(),
            ],
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: AppDimensions.space6),
          Text(
            OnboardingStrings.vehicleNumberHelper,
            style: AppTextStyles.caption(color: AppColors.textMuted).copyWith(
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.vehicleModelLabel,
            isOptional: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: modelController,
            hintText: OnboardingStrings.vehicleModelHint,
            prefixIcon: AppAssets.vehicleModel,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.done,
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: AppDimensions.space20),
          const OnboardingInfoCard(
            title: OnboardingStrings.vehicleWhyTitle,
            message: OnboardingStrings.vehicleWhyMessage,
          ),
        ],
      ),
    );
  }
}

class _UpperCaseFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    return newValue.copyWith(
      text: newValue.text.toUpperCase(),
      selection: newValue.selection,
    );
  }
}
