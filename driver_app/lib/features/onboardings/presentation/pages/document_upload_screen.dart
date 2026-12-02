import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/document_upload_content.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/consent_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/document_upload_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Upload step for one [DocumentType] — Driving Licence, Aadhaar, PAN or
/// Police Clearance. Layout and behaviour are shared; copy comes from
/// [DocumentUploadContent].
///
/// Static chrome (app bar / progress) is not rebuilt on controller ticks;
/// only the body and bottom bar listen for picks / enablement.
class DocumentUploadScreen extends StatelessWidget {
  const DocumentUploadScreen({
    super.key,
    required this.type,
    required this.controller,
    this.totalSteps = OnboardingSteps.total,
  });

  final DocumentType type;
  final DocumentOnboardingController controller;
  final int totalSteps;

  int get currentStep => OnboardingSteps.document(type);

  Future<void> _onSlotTap(BuildContext context, DocumentSide side) async {
    final source = await ImageSourceSheet.show(context);
    if (source == null || !context.mounted) return;

    final failure = await controller.pickImage(DocumentSlot(type, side), source);
    if (failure != null && context.mounted) {
      AppSnackBar.error(context, failure.message);
    }
  }

  void _onContinue(BuildContext context) {
    // Require every side on this screen to be selected (or already uploaded).
    if (!controller.isComplete(type)) {
      AppSnackBar.error(
        context,
        OnboardingStrings.uploadRequiredBeforeContinue,
      );
      return;
    }

    // Skip documents that are already complete; go to consent when none left.
    final nextType = controller.nextIncompleteAfter(type);
    Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => nextType == null
            ? ConsentScreen(controller: controller)
            : DocumentUploadScreen(type: nextType, controller: controller),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final content = DocumentUploadContent.of(type);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: OnboardingAppBar(
        title: OnboardingStrings.uploadAppBarTitle,
        currentStep: currentStep,
        totalSteps: totalSteps,
      ),
      body: Column(
        children: [
          OnboardingStepProgress(
            currentStep: currentStep,
            totalSteps: totalSteps,
          ),
          Expanded(
            child: ListenableBuilder(
              listenable: controller,
              builder: (context, _) {
                return Column(
                  children: [
                    Expanded(
                      child: DocumentUploadBody(
                        type: type,
                        content: content,
                        controller: controller,
                        onSlotTap: (side) => _onSlotTap(context, side),
                      ),
                    ),
                    PrimaryBottomBar(
                      label: content.continueLabel,
                      // Every side on this screen must be selected (or already uploaded).
                      enabled: controller.isComplete(type),
                      onPressed: () => _onContinue(context),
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
