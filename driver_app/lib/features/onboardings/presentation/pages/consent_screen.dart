import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/presentation/pages/main_shell_screen.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:flutter/material.dart';

/// Final onboarding step — review shared documents and give consent.
class ConsentScreen extends StatelessWidget {
  const ConsentScreen({super.key, required this.controller});

  final DocumentOnboardingController controller;

  Future<void> _onSubmit(BuildContext context) async {
    final failure = await controller.submitDocuments();
    if (!context.mounted) return;

    if (failure != null) {
      AppSnackBar.error(context, failure.message);
      return;
    }

    AppSnackBar.success(
      context,
      OnboardingStrings.submitSuccessMessage,
    );
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute<void>(
        builder: (_) => const MainShellScreen(),
      ),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: const OnboardingAppBar(
        title: OnboardingStrings.consentAppBarTitle,
      ),
      body: ListenableBuilder(
        listenable: controller,
        builder: (context, _) => Column(
          children: [
            const SizedBox(height: AppDimensions.space8),
            const StepProgressBar(progress: 1),
            Expanded(child: ConsentBody(controller: controller)),
            PrimaryBottomBar(
              label: OnboardingStrings.acceptAndSubmit,
              enabled: controller.canSubmit,
              isLoading: controller.isSubmitting,
              onPressed: () => _onSubmit(context),
            ),
          ],
        ),
      ),
    );
  }
}
