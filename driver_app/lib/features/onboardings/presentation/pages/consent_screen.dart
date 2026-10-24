import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/bank_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:flutter/material.dart';

/// Document consent step — review shared documents, then continue to bank.
///
/// Static chrome (app bar / progress) is not rebuilt on controller ticks;
/// only the bottom bar listens for submit enablement / loading.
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
    Navigator.pushReplacement(
      context,
      MaterialPageRoute<void>(
        builder: (_) => const BankDetailsScreen(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    const progress = 8 / AppDimensions.onboardingTotalSteps;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: const OnboardingAppBar(
        title: OnboardingStrings.consentAppBarTitle,
      ),
      body: Column(
        children: [
          const SizedBox(height: AppDimensions.space8),
          const StepProgressBar(progress: progress),
          Expanded(child: ConsentBody(controller: controller)),
          ListenableBuilder(
            listenable: controller,
            builder: (context, _) {
              return PrimaryBottomBar(
                label: OnboardingStrings.acceptAndSubmit,
                enabled: controller.canSubmit,
                isLoading: controller.isSubmitting,
                onPressed: () => _onSubmit(context),
              );
            },
          ),
        ],
      ),
    );
  }
}
