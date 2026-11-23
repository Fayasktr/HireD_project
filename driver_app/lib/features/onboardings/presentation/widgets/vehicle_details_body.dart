import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/capability_choice_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/office_zone_dropdown_field.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_info_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/required_field_label.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/vehicle_type_grid.dart';
import 'package:flutter/material.dart';

/// Scrollable form: operating location first, then vehicle capabilities.
///
/// Fuel and gear rows appear only when [VehicleType.car] is selected.
/// Shared by onboarding and profile — only the save APIs differ per screen.
class VehicleDetailsBody extends StatelessWidget {
  const VehicleDetailsBody({
    super.key,
    required this.selectedZones,
    required this.onZoneTap,
    required this.selectedVehicleTypes,
    required this.selectedFuelTypes,
    required this.selectedGearTypes,
    required this.onToggleVehicleType,
    required this.onToggleFuelType,
    required this.onToggleGearType,
  });

  final List<HiredOfficeZone> selectedZones;
  final VoidCallback onZoneTap;
  final Set<VehicleType> selectedVehicleTypes;
  final Set<FuelType> selectedFuelTypes;
  final Set<GearType> selectedGearTypes;
  final ValueChanged<VehicleType> onToggleVehicleType;
  final ValueChanged<FuelType> onToggleFuelType;
  final ValueChanged<GearType> onToggleGearType;

  bool get _showCarOptions =>
      selectedVehicleTypes.contains(VehicleType.car);

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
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
            OnboardingStrings.locationTitle,
            style: AppTextStyles.titleLarge(color: AppColors.textPrimary),
          ),
          const SizedBox(height: AppDimensions.space6),
          Text(
            OnboardingStrings.locationSubtitle,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space20),
          const RequiredFieldLabel(
            label: OnboardingStrings.officeZoneLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OfficeZoneDropdownField(
            values: selectedZones,
            onTap: onZoneTap,
          ),
          const SizedBox(height: AppDimensions.space16),
          const OnboardingInfoCard(
            title: OnboardingStrings.locationWhyTitle,
            message: OnboardingStrings.locationWhyMessage,
          ),
          const SizedBox(height: AppDimensions.space32),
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
          const SizedBox(height: AppDimensions.space4),
          Text(
            OnboardingStrings.vehicleTypeHint,
            style: AppTextStyles.caption(color: AppColors.textMuted),
          ),
          const SizedBox(height: AppDimensions.space8),
          VehicleTypeGrid(
            selected: selectedVehicleTypes,
            onToggle: onToggleVehicleType,
          ),
          if (_showCarOptions) ...[
            const SizedBox(height: AppDimensions.space24),
            const RequiredFieldLabel(
              label: OnboardingStrings.fuelTypeLabel,
              isRequired: true,
            ),
            const SizedBox(height: AppDimensions.space4),
            Text(
              OnboardingStrings.fuelTypeHint,
              style: AppTextStyles.caption(color: AppColors.textMuted),
            ),
            const SizedBox(height: AppDimensions.space8),
            Row(
              children: [
                Expanded(
                  child: CapabilityChoiceCard(
                    label: FuelType.electric.label,
                    icon: Icons.electric_car_rounded,
                    isSelected: selectedFuelTypes.contains(FuelType.electric),
                    onTap: () => onToggleFuelType(FuelType.electric),
                  ),
                ),
                const SizedBox(width: AppDimensions.vehicleTypeTileGap),
                Expanded(
                  child: CapabilityChoiceCard(
                    label: FuelType.fuel.label,
                    icon: Icons.local_gas_station_rounded,
                    isSelected: selectedFuelTypes.contains(FuelType.fuel),
                    onTap: () => onToggleFuelType(FuelType.fuel),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppDimensions.space24),
            const RequiredFieldLabel(
              label: OnboardingStrings.gearTypeLabel,
              isRequired: true,
            ),
            const SizedBox(height: AppDimensions.space4),
            Text(
              OnboardingStrings.gearTypeHint,
              style: AppTextStyles.caption(color: AppColors.textMuted),
            ),
            const SizedBox(height: AppDimensions.space8),
            Row(
              children: [
                Expanded(
                  child: CapabilityChoiceCard(
                    label: GearType.manual.label,
                    icon: Icons.settings_rounded,
                    isSelected: selectedGearTypes.contains(GearType.manual),
                    onTap: () => onToggleGearType(GearType.manual),
                  ),
                ),
                const SizedBox(width: AppDimensions.vehicleTypeTileGap),
                Expanded(
                  child: CapabilityChoiceCard(
                    label: GearType.automatic.label,
                    icon: Icons.hdr_auto_rounded,
                    isSelected: selectedGearTypes.contains(GearType.automatic),
                    onTap: () => onToggleGearType(GearType.automatic),
                  ),
                ),
              ],
            ),
          ],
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
