import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_vehicle_details_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/pages/operating_location_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/profile_picture_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/vehicle_details_body.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:flutter/material.dart';

/// Multi-select vehicle capabilities — after the profile selfie step.
///
/// Fuel and gear choices appear only when Car is selected (alone or with
/// other types). Non-car selections default to fuel + manual for the API.
class VehicleDetailsScreen extends StatefulWidget {
  const VehicleDetailsScreen({
    super.key,
    this.currentStep = 3,
    this.totalSteps = AppDimensions.onboardingTotalSteps,
    this.saveVehicleDetails,
    this.skipProfilePictureGate = false,
  });

  final int currentStep;
  final int totalSteps;

  /// Injectable for widget tests; production uses [OnboardingInjector].
  final SaveVehicleDetailsUseCase? saveVehicleDetails;

  /// When false (default), redirects to [ProfilePictureScreen] if the selfie
  /// flag is not set — keeps OTP → profile without editing authentication.
  final bool skipProfilePictureGate;

  @override
  State<VehicleDetailsScreen> createState() => _VehicleDetailsScreenState();
}

class _VehicleDetailsScreenState extends State<VehicleDetailsScreen> {
  late final SaveVehicleDetailsUseCase _saveVehicleDetails;
  final Set<VehicleType> _vehicleTypes = {};
  final Set<FuelType> _fuelTypes = {};
  final Set<GearType> _gearTypes = {};
  bool _isSaving = false;
  bool _checkingProfileGate = true;

  double get _progress =>
      widget.currentStep.clamp(1, widget.totalSteps) / widget.totalSteps;

  DriverVehicleCapabilities get _capabilities => DriverVehicleCapabilities(
        vehicleTypes: Set.unmodifiable(_vehicleTypes),
        fuelTypes: Set.unmodifiable(_fuelTypes),
        gearTypes: Set.unmodifiable(_gearTypes),
      );

  bool get _canContinue => !_isSaving && _capabilities.isComplete;

  @override
  void initState() {
    super.initState();
    _saveVehicleDetails = widget.saveVehicleDetails ??
        OnboardingInjector.createSaveVehicleDetailsUseCase();
    WidgetsBinding.instance.addPostFrameCallback((_) => _ensureProfilePicture());
  }

  Future<void> _ensureProfilePicture() async {
    if (widget.skipProfilePictureGate) {
      if (mounted) setState(() => _checkingProfileGate = false);
      return;
    }

    final uploaded =
        await OnboardingInjector.createLocalDataSource().isProfilePictureUploaded();
    if (!mounted) return;

    if (!uploaded) {
      Navigator.pushReplacement(
        context,
        MaterialPageRoute<void>(
          builder: (_) => const ProfilePictureScreen(),
        ),
      );
      return;
    }

    setState(() => _checkingProfileGate = false);
  }

  void _toggleVehicleType(VehicleType type) {
    setState(() {
      if (!_vehicleTypes.add(type)) {
        _vehicleTypes.remove(type);
      }
      // Fuel / gear only apply to Car — drop stale picks when Car is off.
      if (!_vehicleTypes.contains(VehicleType.car)) {
        _fuelTypes.clear();
        _gearTypes.clear();
      }
    });
  }

  void _toggleFuelType(FuelType type) {
    setState(() {
      if (!_fuelTypes.add(type)) {
        _fuelTypes.remove(type);
      }
    });
  }

  void _toggleGearType(GearType type) {
    setState(() {
      if (!_gearTypes.add(type)) {
        _gearTypes.remove(type);
      }
    });
  }

  Future<void> _onContinue() async {
    if (!_canContinue) {
      AppSnackBar.error(
        context,
        OnboardingStrings.vehicleCapabilitiesRequired,
      );
      return;
    }

    setState(() => _isSaving = true);

    final outcome = await _saveVehicleDetails(_capabilities);

    if (!mounted) return;
    setState(() => _isSaving = false);

    await outcome.fold(
      (failure) async {
        AppSnackBar.error(context, failure.message);
      },
      (_) async {
        Navigator.push(
          context,
          MaterialPageRoute<void>(
            builder: (_) => const OperatingLocationScreen(currentStep: 4),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_checkingProfileGate) {
      return const Scaffold(
        backgroundColor: AppColors.scaffoldBackground,
        body: Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: OnboardingStepAppBar(
        currentStep: widget.currentStep,
        totalSteps: widget.totalSteps,
      ),
      body: Column(
        children: [
          const SizedBox(height: AppDimensions.space8),
          StepProgressBar(progress: _progress),
          Expanded(
            child: VehicleDetailsBody(
              selectedVehicleTypes: _vehicleTypes,
              selectedFuelTypes: _fuelTypes,
              selectedGearTypes: _gearTypes,
              onToggleVehicleType: _toggleVehicleType,
              onToggleFuelType: _toggleFuelType,
              onToggleGearType: _toggleGearType,
            ),
          ),
          PrimaryBottomBar(
            label: OnboardingStrings.continueLabel,
            enabled: _canContinue,
            isLoading: _isSaving,
            onPressed: _onContinue,
          ),
        ],
      ),
    );
  }
}
