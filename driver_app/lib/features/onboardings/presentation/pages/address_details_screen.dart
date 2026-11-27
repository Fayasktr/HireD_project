import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/pages/vehicle_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/address_details_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/address_fields_section.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';

/// Collects permanent + current residential address (no API yet).
///
/// Placed after profile photo and before vehicle + interested regions.
class AddressDetailsScreen extends StatefulWidget {
  const AddressDetailsScreen({
    super.key,
    this.currentStep = OnboardingSteps.address,
    this.totalSteps = OnboardingSteps.total,
    this.onContinue,
  });

  final int currentStep;
  final int totalSteps;

  /// When set (widget tests), called instead of navigating to vehicle details.
  final VoidCallback? onContinue;

  @override
  State<AddressDetailsScreen> createState() => _AddressDetailsScreenState();
}

class _AddressDetailsScreenState extends State<AddressDetailsScreen> {
  final _permanent = AddressFieldControllers();
  final _current = AddressFieldControllers();
  bool _sameAsPermanent = false;

  bool get _canContinue {
    if (!_permanent.isComplete) return false;
    if (_sameAsPermanent) return true;
    return _current.isComplete;
  }

  @override
  void dispose() {
    _permanent.dispose();
    _current.dispose();
    super.dispose();
  }

  void _onFieldsChanged() {
    if (_sameAsPermanent) {
      _current.copyFrom(_permanent);
    }
    setState(() {});
  }

  void _onSameAsPermanentChanged(bool value) {
    setState(() {
      _sameAsPermanent = value;
      if (value) {
        _current.copyFrom(_permanent);
      }
    });
  }

  void _onContinue() {
    if (_permanent.hasInvalidPin ||
        (!_sameAsPermanent && _current.hasInvalidPin)) {
      AppSnackBar.error(context, OnboardingStrings.addressInvalidPin);
      return;
    }

    if (!_canContinue) {
      AppSnackBar.error(
        context,
        OnboardingStrings.addressRequiredBeforeContinue,
      );
      return;
    }

    if (_sameAsPermanent) {
      _current.copyFrom(_permanent);
    }

    final onContinue = widget.onContinue;
    if (onContinue != null) {
      onContinue();
      return;
    }

    Navigator.pushReplacement(
      context,
      MaterialPageRoute<void>(
        builder: (_) => const VehicleDetailsScreen(
          currentStep: OnboardingSteps.vehicleAndLocation,
          skipProfilePictureGate: true,
        ),
      ),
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
            child: AddressDetailsBody(
              permanent: _permanent,
              current: _current,
              sameAsPermanent: _sameAsPermanent,
              onSameAsPermanentChanged: _onSameAsPermanentChanged,
              onChanged: _onFieldsChanged,
            ),
          ),
          PrimaryBottomBar(
            label: OnboardingStrings.continueLabel,
            enabled: _canContinue,
            onPressed: _onContinue,
          ),
        ],
      ),
    );
  }
}
