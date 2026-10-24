import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';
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

/// Vehicle types + plate/model form — after the profile selfie step.
class VehicleDetailsScreen extends StatefulWidget {
  const VehicleDetailsScreen({
    super.key,
    this.currentStep = 3,
    this.totalSteps = AppDimensions.onboardingTotalSteps,
    this.skipProfilePictureGate = false,
  });

  final int currentStep;
  final int totalSteps;

  /// When false (default), redirects to [ProfilePictureScreen] if the selfie
  /// flag is not set — keeps OTP → profile without editing authentication.
  final bool skipProfilePictureGate;

  @override
  State<VehicleDetailsScreen> createState() => _VehicleDetailsScreenState();
}

class _VehicleDetailsScreenState extends State<VehicleDetailsScreen> {
  late final SaveVehicleDetailsUseCase _saveVehicleDetails;
  VehicleType? _selectedType;
  final _numberController = TextEditingController();
  final _modelController = TextEditingController();
  bool _isSaving = false;
  bool _checkingProfileGate = true;

  double get _progress =>
      widget.currentStep.clamp(1, widget.totalSteps) / widget.totalSteps;

  bool get _canContinue =>
      !_isSaving &&
      _selectedType != null &&
      _numberController.text.trim().length >= 4;

  @override
  void initState() {
    super.initState();
    _saveVehicleDetails = OnboardingInjector.createSaveVehicleDetailsUseCase();
    _numberController.addListener(_onFieldChanged);
    _modelController.addListener(_onFieldChanged);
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

  @override
  void dispose() {
    _numberController.dispose();
    _modelController.dispose();
    super.dispose();
  }

  void _onFieldChanged() => setState(() {});

  Future<void> _onContinue() async {
    final type = _selectedType;
    if (type == null || _isSaving) return;

    setState(() => _isSaving = true);

    final outcome = await _saveVehicleDetails(
      VehicleDetails(
        vehicleType: type,
        vehicleNumber: _numberController.text,
        vehicleModel: _modelController.text,
      ),
    );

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
              selectedType: _selectedType,
              onTypeSelected: (type) => setState(() => _selectedType = type),
              numberController: _numberController,
              modelController: _modelController,
              onChanged: _onFieldChanged,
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
