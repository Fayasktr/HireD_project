import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_upload_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Document info + consent step — shown before any document upload.
///
/// Tells the driver which documents to keep ready and why HireD collects
/// them, links the privacy policy, and only enables Continue after the
/// driver accepts consent. No upload or submit happens here; each
/// document is uploaded from its own screen.
class DocumentInfoConsentScreen extends StatelessWidget {
  const DocumentInfoConsentScreen({
    super.key,
    required this.controller,
    this.startType,
    this.currentStep = OnboardingSteps.documentInfo,
    this.totalSteps = OnboardingSteps.total,
  });

  final DocumentOnboardingController controller;

  /// First incomplete document to open after consent.
  final DocumentType? startType;
  final int currentStep;
  final int totalSteps;

  void _onContinue(BuildContext context) {
    if (!controller.consentAccepted) return;
    final target = startType ?? _firstIncomplete() ?? DocumentType.values.last;
    Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => DocumentUploadScreen(
          type: target,
          controller: controller,
        ),
      ),
    );
  }

  DocumentType? _firstIncomplete() {
    for (final type in DocumentType.values) {
      if (!controller.isComplete(type)) return type;
    }
    return null;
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
                label: OnboardingStrings.continueLabel,
                enabled: controller.consentAccepted,
                onPressed: () => _onContinue(context),
              );
            },
          ),
        ],
      ),
    );
  }
}
