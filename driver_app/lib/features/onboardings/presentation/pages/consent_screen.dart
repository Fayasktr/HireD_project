import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/bank_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Document consent step — review shared documents, then continue to bank.
///
/// Static chrome (app bar / progress) is not rebuilt on controller ticks;
/// only the bottom bar listens for submit enablement / loading.
class ConsentScreen extends StatelessWidget {
  const ConsentScreen({
    super.key,
    required this.controller,
    this.currentStep = OnboardingSteps.consent,
    this.totalSteps = OnboardingSteps.total,
  });

  final DocumentOnboardingController controller;
  final int currentStep;
  final int totalSteps;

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
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: OnboardingAppBar(
        title: OnboardingStrings.consentAppBarTitle,
        currentStep: currentStep,
        totalSteps: totalSteps,
      ),
      body: Column(
        children: [
          OnboardingStepProgress(
            currentStep: currentStep,
            totalSteps: totalSteps,
          ),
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
