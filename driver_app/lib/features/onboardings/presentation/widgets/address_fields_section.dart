import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_prefixed_field.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/required_field_label.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Controllers for one residential address block.
class AddressFieldControllers {
  AddressFieldControllers();

  final houseName = TextEditingController();
  final addressLine = TextEditingController();
  final district = TextEditingController();
  final state = TextEditingController();
  final pinCode = TextEditingController();

  void copyFrom(AddressFieldControllers other) {
    houseName.text = other.houseName.text;
    addressLine.text = other.addressLine.text;
    district.text = other.district.text;
    state.text = other.state.text;
    pinCode.text = other.pinCode.text;
  }

  bool get isComplete {
    return houseName.text.trim().isNotEmpty &&
        addressLine.text.trim().isNotEmpty &&
        district.text.trim().isNotEmpty &&
        state.text.trim().isNotEmpty &&
        _isValidPin(pinCode.text.trim());
  }

  bool get hasInvalidPin {
    final pin = pinCode.text.trim();
    return pin.isNotEmpty && !_isValidPin(pin);
  }

  static bool _isValidPin(String value) =>
      RegExp(r'^\d{6}$').hasMatch(value);

  /// Controllers for ListenableBuilder scopes (CTA enablement).
  List<Listenable> get listenable =>
      [houseName, addressLine, district, state, pinCode];

  void dispose() {
    houseName.dispose();
    addressLine.dispose();
    district.dispose();
    state.dispose();
    pinCode.dispose();
  }
}

/// House / street / district / state / PIN fields for one address.
class AddressFieldsSection extends StatelessWidget {
  const AddressFieldsSection({
    super.key,
    required this.title,
    required this.controllers,
    required this.onChanged,
    this.enabled = true,
  });

  final String title;
  final AddressFieldControllers controllers;
  final VoidCallback onChanged;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(
      color: enabled ? AppColors.surface : AppColors.surfaceContainerLow,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: AppTextStyles.titleSmall(
              color: AppColors.onSurface,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.houseNameLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: controllers.houseName,
            hintText: OnboardingStrings.houseNameHint,
            prefixIcon: AppAssets.mapPin,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            enabled: enabled,
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.addressLineLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: controllers.addressLine,
            hintText: OnboardingStrings.addressLineHint,
            prefixIcon: AppAssets.mapPin,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            enabled: enabled,
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.addressDistrictLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: controllers.district,
            hintText: OnboardingStrings.addressDistrictHint,
            prefixIcon: AppAssets.district,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            enabled: enabled,
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.addressStateLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: controllers.state,
            hintText: OnboardingStrings.addressStateHint,
            prefixIcon: AppAssets.district,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            enabled: enabled,
            onChanged: (_) => onChanged(),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.addressPinLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: controllers.pinCode,
            hintText: OnboardingStrings.addressPinHint,
            prefixIcon: AppAssets.hash,
            keyboardType: TextInputType.number,
            textInputAction: TextInputAction.done,
            enabled: enabled,
            inputFormatters: [
              FilteringTextInputFormatter.digitsOnly,
              LengthLimitingTextInputFormatter(6),
            ],
            onChanged: (_) => onChanged(),
          ),
        ],
      ),
    );
  }
}