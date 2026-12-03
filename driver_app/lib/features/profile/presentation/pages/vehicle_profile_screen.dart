import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/office_zone_picker_sheet.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/vehicle_details_body.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/controllers/vehicle_profile_controller.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Profile → Vehicle details (operating location + capabilities editor).
///
/// UI matches onboarding [VehicleDetailsBody]; APIs are profile
/// `GET /driver/me/vehicle`, `PUT /driver/me/location`, and
/// `GET`/`PATCH /driver/me/vehicle-capabilities`, plus public regions.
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
  bool _zonesFailureSnackShown = false;

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_onControllerChanged);
    widget.controller.load();
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onControllerChanged);
    super.dispose();
  }

  void _onControllerChanged() {
    if (!mounted) return;
    if (widget.controller.phase == ProfileLoadPhase.loading) {
      _zonesFailureSnackShown = false;
      return;
    }
    if (_zonesFailureSnackShown) return;
    if (widget.controller.phase == ProfileLoadPhase.loaded &&
        widget.controller.zonesLoadFailed) {
      _zonesFailureSnackShown = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        AppSnackBar.error(context, ProfileStrings.operatingRegionsLoadFailed);
      });
    }
  }

  Future<void> _onZoneTap() async {
    final controller = widget.controller;
    if (controller.zones.isEmpty) return;
    final selected = await OfficeZonePickerSheet.show(
      context,
      zones: controller.zones,
      initial: controller.selectedZones,
    );
    if (selected == null || !mounted) return;
    controller.selectZones(selected);
  }

  Future<void> _onSave() async {
    final error = await widget.controller.save();
    if (!mounted) return;
    if (error == null) {
      AppSnackBar.success(context, ProfileStrings.vehicleCapabilitiesUpdated);
      return;
    }
    AppSnackBar.error(context, error);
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
            ProfileLoadPhase.loaded => Column(
                children: [
                  if (!controller.canEdit)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                      child: Text(
                        ProfileStrings.profileReadOnlyWhileReview,
                        style: AppTextStyles.bodySmall(
                          color: AppColors.onSurfaceVariant,
                        ),
                      ),
                    ),
                  Expanded(
                    child: RefreshIndicator(
                      onRefresh: controller.refresh,
                      child: VehicleDetailsBody(
                        selectedZones: controller.selectedZones,
                        onZoneTap: controller.canEdit ? _onZoneTap : () {},
                        selectedVehicleTypes: controller.vehicleTypes,
                        selectedFuelTypes: controller.fuelTypes,
                        selectedGearTypes: controller.gearTypes,
                        onToggleVehicleType: controller.canEdit
                            ? controller.toggleVehicleType
                            : (_) {},
                        onToggleFuelType: controller.canEdit
                            ? controller.toggleFuelType
                            : (_) {},
                        onToggleGearType: controller.canEdit
                            ? controller.toggleGearType
                            : (_) {},
                      ),
                    ),
                  ),
                  if (controller.canEdit)
                    PrimaryBottomBar(
                      label: ProfileStrings.vehicleSaveCta,
                      enabled: controller.canSave,
                      isLoading: controller.isSaving,
                      onPressed: _onSave,
                    ),
                ],
              ),
          };
        },
      ),
    );
  }
}

