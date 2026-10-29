import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/kerala_district.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_operating_location_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_onboarding_flow.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/district_picker_sheet.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/operating_location_body.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';

/// Legacy operating-location-only screen (not in the live flow).
///
/// Vehicle details now owns office-zone selection. Kept for parity of cancel /
/// step chrome if this route is opened from an old deep link.
class OperatingLocationScreen extends StatefulWidget {
  const OperatingLocationScreen({
    super.key,
    this.currentStep = OnboardingSteps.vehicleAndLocation,
    this.totalSteps = OnboardingSteps.total,
  });

  final int currentStep;
  final int totalSteps;

  @override
  State<OperatingLocationScreen> createState() =>
      _OperatingLocationScreenState();
}

class _OperatingLocationScreenState extends State<OperatingLocationScreen> {
  late final SaveOperatingLocationUseCase _saveOperatingLocation;
  KeralaDistrict? _district;
  final _pincodeController = TextEditingController();
  final _localityController = TextEditingController();
  bool _isSaving = false;

  bool get _canContinue =>
      !_isSaving &&
      _district != null &&
      _pincodeController.text.length == AppDimensions.pincodeLength;

  @override
  void initState() {
    super.initState();
    _saveOperatingLocation =
        OnboardingInjector.createSaveOperatingLocationUseCase();
    _pincodeController.addListener(_onFieldChanged);
    _localityController.addListener(_onFieldChanged);
  }

  @override
  void dispose() {
    _pincodeController.dispose();
    _localityController.dispose();
    super.dispose();
  }

  void _onFieldChanged() => setState(() {});

  Future<void> _onDistrictTap() async {
    final selected = await DistrictPickerSheet.show(
      context,
      initial: _district,
    );
    if (selected == null || !mounted) return;
    setState(() => _district = selected);
  }

  Future<void> _onContinue() async {
    final district = _district;
    if (district == null || _isSaving) return;

    setState(() => _isSaving = true);

    final outcome = await _saveOperatingLocation(
      OperatingLocation(
        zone: district.label,
        pincode: _pincodeController.text,
        locality: _localityController.text,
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
            builder: (_) => const DocumentOnboardingFlow(),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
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
            child: OperatingLocationBody(
              district: _district,
              onDistrictTap: _onDistrictTap,
              pincodeController: _pincodeController,
              localityController: _localityController,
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
