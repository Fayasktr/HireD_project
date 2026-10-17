import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/controllers/vehicle_profile_controller.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:flutter/material.dart';

/// Profile → Vehicle details.
class VehicleProfileScreen extends StatefulWidget {
  const VehicleProfileScreen({
    super.key,
    required this.controller,
  });

  final VehicleProfileController controller;

  @override
  State<VehicleProfileScreen> createState() => _VehicleProfileScreenState();
}

class _VehicleProfileScreenState extends State<VehicleProfileScreen> {
  @override
  void initState() {
    super.initState();
    widget.controller.load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          ProfileStrings.vehicleDetailsTitle,
          style: AppTextStyles.titleMedium(color: AppColors.onSurface),
        ),
        backgroundColor: AppColors.scaffoldBackground,
      ),
      body: ListenableBuilder(
        listenable: widget.controller,
        builder: (context, _) {
          final controller = widget.controller;
          return switch (controller.phase) {
            ProfileLoadPhase.initial ||
            ProfileLoadPhase.loading =>
              const ProfileLoadingView(),
            ProfileLoadPhase.noInternet => ProfileErrorView(
                title: ProfileStrings.errorNoInternetTitle,
                body: ProfileStrings.errorNoInternetBody,
                onRetry: controller.retry,
              ),
            ProfileLoadPhase.error => ProfileErrorView(
                title: ProfileStrings.errorTitle,
                body: controller.errorMessage ?? ProfileStrings.errorBody,
                onRetry: controller.retry,
              ),
            ProfileLoadPhase.unauthorized => const ProfileErrorView(
                title: ProfileStrings.unauthorizedTitle,
                body: ProfileStrings.unauthorizedBody,
              ),
            ProfileLoadPhase.notFound => const ProfileErrorView(
                title: ProfileStrings.notFoundTitle,
                body: ProfileStrings.notFoundBody,
              ),
            ProfileLoadPhase.loaded => _LoadedVehicleProfile(
                controller: controller,
              ),
          };
        },
      ),
    );
  }
}

class _LoadedVehicleProfile extends StatelessWidget {
  const _LoadedVehicleProfile({required this.controller});

  final VehicleProfileController controller;

  @override
  Widget build(BuildContext context) {
    final profile = controller.profile;
    if (profile == null) {
      return ProfileErrorView(
        title: ProfileStrings.errorTitle,
        body: ProfileStrings.errorBody,
        onRetry: controller.retry,
      );
    }

    final vehicle = profile.vehicle;
    final location = profile.location;

    return RefreshIndicator(
      onRefresh: controller.refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space8,
          AppDimensions.screenPaddingH,
          AppDimensions.screenPaddingBottom,
        ),
        children: [
          Text(
            ProfileStrings.sectionVehicle,
            style: AppTextStyles.titleMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.surfaceCard,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(color: AppColors.borderDefault),
            ),
            child: Padding(
              padding: const EdgeInsets.all(AppDimensions.space16),
              child: Column(
                children: [
                  ProfileFieldRow(
                    label: ProfileStrings.labelVehicleType,
                    value: vehicle.vehicleType?.label,
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelVehicleNumber,
                    value: vehicle.vehicleNumber,
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelVehicleModel,
                    value: vehicle.vehicleModel,
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppDimensions.space20),
          Text(
            ProfileStrings.sectionLocation,
            style: AppTextStyles.titleMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.surfaceCard,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(color: AppColors.borderDefault),
            ),
            child: Padding(
              padding: const EdgeInsets.all(AppDimensions.space16),
              child: Column(
                children: [
                  ProfileFieldRow(
                    label: ProfileStrings.labelDistrict,
                    value: location.district,
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelPincode,
                    value: location.pincode,
                  ),
                  ProfileFieldRow(
                    label: ProfileStrings.labelLocality,
                    value: location.locality,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
