import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/profile_picture_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/vehicle_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/profile_picture_body.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';

/// Mandatory selfie step — shown right after OTP, before vehicle details.
class ProfilePictureScreen extends StatefulWidget {
  const ProfilePictureScreen({
    super.key,
    this.driverName,
    this.controller,
    this.currentStep = OnboardingSteps.profilePicture,
    this.totalSteps = OnboardingSteps.total,
  });

  /// Optional name from registration; otherwise resolved from status.
  final String? driverName;

  /// Injectable for widget tests; production uses [OnboardingInjector].
  final ProfilePictureController? controller;

  final int currentStep;
  final int totalSteps;

  @override
  State<ProfilePictureScreen> createState() => _ProfilePictureScreenState();
}

class _ProfilePictureScreenState extends State<ProfilePictureScreen> {
  late final ProfilePictureController _controller;
  late final bool _ownsController;

  @override
  void initState() {
    super.initState();
    _ownsController = widget.controller == null;
    _controller = widget.controller ??
        OnboardingInjector.createProfilePictureController(
          initialDriverName: widget.driverName,
        );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _controller.loadDriverName();
    });
  }

  @override
  void dispose() {
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  Future<void> _onPickPhoto() async {
    final source = await ImageSourceSheet.show(context);
    if (source == null || !mounted) return;

    final failure = await _controller.pickImage(source);
    if (failure != null && mounted) {
      AppSnackBar.error(context, failure.message);
    }
  }

  Future<void> _onContinue() async {
    if (!_controller.canContinue) {
      AppSnackBar.error(
        context,
        OnboardingStrings.profilePictureRequired,
      );
      return;
    }

    final failure = await _controller.uploadSelected();
    if (!mounted) return;

    if (failure != null) {
      AppSnackBar.error(
        context,
        failure.message.isNotEmpty
            ? failure.message
            : OnboardingStrings.profilePictureUploadFailed,
      );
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
            child: ListenableBuilder(
              listenable: _controller,
              builder: (context, _) {
                return Column(
                  children: [
                    Expanded(
                      child: ProfilePictureBody(
                        driverName: _controller.driverName.isEmpty
                            ? (widget.driverName ?? 'Driver')
                            : _controller.driverName,
                        imagePath: _controller.imagePath,
                        isUploading: _controller.isUploading,
                        onPickPhoto: _onPickPhoto,
                      ),
                    ),
                    PrimaryBottomBar(
                      label: OnboardingStrings.continueLabel,
                      enabled: _controller.canContinue,
                      isLoading: _controller.isUploading,
                      onPressed: _onContinue,
                    ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
