import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/data/datasources/office_zones_datasource.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/fuel_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/gear_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_operating_location_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_vehicle_details_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/onboarding_session_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/address_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_onboarding_flow.dart';
import 'package:driver_app/features/onboardings/presentation/pages/profile_picture_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/office_zone_picker_sheet.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/vehicle_details_body.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Operating location + multi-select vehicle capabilities (onboarding).
///
/// Location list comes from public `GET /regions`. Vehicle save uses
/// `PUT /driver-onboarding/profile/vehicle`. Location save uses
/// `PUT /driver-onboarding/profile/location` with `zone` + `regionIds`.
class VehicleDetailsScreen extends StatefulWidget {
  const VehicleDetailsScreen({
    super.key,
    this.currentStep = OnboardingSteps.vehicleAndLocation,
    this.totalSteps = OnboardingSteps.total,
    this.saveVehicleDetails,
    this.saveOperatingLocation,
    this.officeZonesDataSource,
    this.skipProfilePictureGate = false,
    this.session,
  });

  final int currentStep;
  final int totalSteps;

  /// Shared onboarding state; production uses [OnboardingInjector].
  final OnboardingSessionController? session;

  /// Injectable for widget tests; production uses [OnboardingInjector].
  final SaveVehicleDetailsUseCase? saveVehicleDetails;

  /// Injectable for widget tests; production uses [OnboardingInjector].
  final SaveOperatingLocationUseCase? saveOperatingLocation;

  /// Injectable for widget tests; production uses [OnboardingInjector].
  final OfficeZonesDataSource? officeZonesDataSource;

  /// When false (default), redirects to [ProfilePictureScreen] if the selfie
  /// flag is not set — keeps OTP → profile without editing authentication.
  final bool skipProfilePictureGate;

  @override
  State<VehicleDetailsScreen> createState() => _VehicleDetailsScreenState();
}

class _VehicleDetailsScreenState extends State<VehicleDetailsScreen> {
  late final SaveVehicleDetailsUseCase _saveVehicleDetails;
  late final SaveOperatingLocationUseCase _saveOperatingLocation;
  late final OfficeZonesDataSource _officeZonesDataSource;
  late final OnboardingSessionController _session;

  List<HiredOfficeZone> _zones = const [];
  List<HiredOfficeZone> _selectedZones = const [];
  final Set<VehicleType> _vehicleTypes = {};
  final Set<FuelType> _fuelTypes = {};
  final Set<GearType> _gearTypes = {};
  bool _isSaving = false;
  bool _checkingProfileGate = true;
  bool _loadingZones = true;

  DriverVehicleCapabilities get _capabilities => DriverVehicleCapabilities(
    vehicleTypes: Set.unmodifiable(_vehicleTypes),
    fuelTypes: Set.unmodifiable(_fuelTypes),
    gearTypes: Set.unmodifiable(_gearTypes),
  );

  bool get _canContinue =>
      !_isSaving &&
      !_loadingZones &&
      _selectedZones.isNotEmpty &&
      _capabilities.isComplete;

  @override
  void initState() {
    super.initState();
    _saveVehicleDetails =
        widget.saveVehicleDetails ??
        OnboardingInjector.createSaveVehicleDetailsUseCase();
    _saveOperatingLocation =
        widget.saveOperatingLocation ??
        OnboardingInjector.createSaveOperatingLocationUseCase();
    _officeZonesDataSource =
        widget.officeZonesDataSource ??
        OnboardingInjector.createOfficeZonesDataSource();
    _session = widget.session ?? OnboardingInjector.createSession();
    // Restore picks made earlier in this session (driver went back).
    final savedCaps = _session.savedCapabilities;
    if (savedCaps != null) {
      _vehicleTypes.addAll(savedCaps.vehicleTypes);
      _fuelTypes.addAll(savedCaps.fuelTypes);
      _gearTypes.addAll(savedCaps.gearTypes);
    }
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      await _ensureProfilePicture();
      if (!mounted || _checkingProfileGate) return;
      await _loadZones();
    });
  }

  Future<void> _ensureProfilePicture() async {
    if (widget.skipProfilePictureGate) {
      if (mounted) setState(() => _checkingProfileGate = false);
      return;
    }

    final uploaded = await OnboardingInjector.createLocalDataSource()
        .isProfilePictureUploaded();
    if (!mounted) return;

    if (!uploaded) {
      Navigator.pushReplacement(
        context,
        MaterialPageRoute<void>(builder: (_) => const ProfilePictureScreen()),
      );
      return;
    }

    final addressSubmitted = await OnboardingInjector.createLocalDataSource()
        .isAddressSubmitted();
    if (!mounted) return;
    if (!addressSubmitted) {
      Navigator.pushReplacement(
        context,
        MaterialPageRoute<void>(builder: (_) => const AddressDetailsScreen()),
      );
      return;
    }

    setState(() => _checkingProfileGate = false);
  }

  Future<void> _loadZones() async {
    setState(() => _loadingZones = true);
    try {
      final zones = await _officeZonesDataSource.getOfficeZones();
      if (!mounted) return;
      setState(() {
        _zones = zones;
        // Restore zones picked earlier in this session (driver went back).
        final saved = _session.savedLocation;
        if (saved != null && _selectedZones.isEmpty) {
          _selectedZones = zones
              .where((zone) => saved.regionIds.contains(zone.id))
              .toList();
        }
        _loadingZones = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _zones = const [];
        _loadingZones = false;
      });
      AppSnackBar.error(context, OnboardingStrings.officeZonesLoadFailed);
    }
  }

  Future<void> _onZoneTap() async {
    if (_zones.isEmpty) return;
    final selected = await OfficeZonePickerSheet.show(
      context,
      zones: _zones,
      initial: _selectedZones,
    );
    if (selected == null || !mounted) return;
    setState(() => _selectedZones = selected);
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
    if (_selectedZones.isEmpty) {
      AppSnackBar.error(context, OnboardingStrings.officeZoneRequired);
      return;
    }
    if (!_capabilities.isComplete) {
      AppSnackBar.error(context, OnboardingStrings.vehicleCapabilitiesRequired);
      return;
    }
    if (_isSaving) return;

    final primary = _selectedZones.first;
    final location = OperatingLocation(
      zone: primary.name,
      pincode: primary.pincode,
      regionId: primary.id,
      regionIds: _selectedZones.map((zone) => zone.id).toList(),
    );
    final capabilities = _capabilities;

    void goNext() {
      Navigator.push(
        context,
        MaterialPageRoute<void>(builder: (_) => const DocumentOnboardingFlow()),
      );
    }

    // Nothing changed since the last save — just move on, no re-upload.
    if (_session.isLocationUnchanged(location) &&
        _session.isCapabilitiesUnchanged(capabilities)) {
      goNext();
      return;
    }

    setState(() => _isSaving = true);

    // Location first (UI order), then vehicle — vehicle PUT wiring unchanged.
    // Each save is skipped when that part is unchanged.
    if (!_session.isLocationUnchanged(location)) {
      final locationOutcome = await _saveOperatingLocation(location);

      if (!mounted) return;

      final locationFailed = locationOutcome.fold(
        (failure) {
          AppSnackBar.error(context, failure.message);
          return true;
        },
        (_) {
          _session.markLocationSaved(location);
          return false;
        },
      );
      if (locationFailed) {
        setState(() => _isSaving = false);
        return;
      }
    }

    if (_session.isCapabilitiesUnchanged(capabilities)) {
      if (!mounted) return;
      setState(() => _isSaving = false);
      goNext();
      return;
    }

    final vehicleOutcome = await _saveVehicleDetails(capabilities);

    if (!mounted) return;
    setState(() => _isSaving = false);

    await vehicleOutcome.fold(
      (failure) async {
        AppSnackBar.error(context, failure.message);
      },
      (_) async {
        _session.markCapabilitiesSaved(capabilities);
        goNext();
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_checkingProfileGate || _loadingZones) {
      return const Scaffold(
        backgroundColor: AppColors.background,
        body: Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: OnboardingStepAppBar(
        currentStep: widget.currentStep,
        totalSteps: widget.totalSteps,
      ),
      body: Column(
        children: [
          OnboardingStepProgress(
            currentStep: widget.currentStep,
            totalSteps: widget.totalSteps,
          ),
          Expanded(
            child: VehicleDetailsBody(
              selectedZones: _selectedZones,
              onZoneTap: _onZoneTap,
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
