import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/document_upload_content.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/bank_details_screen.dart';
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
/// Continue uploads this document right away, so progress survives an
/// app kill or network drop. The last document also submits onboarding
/// for review, then moves to the (optional) bank step.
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

    final failure = await controller.pickImage(
      DocumentSlot(type, side),
      source,
    );
    if (failure != null && context.mounted) {
      AppSnackBar.error(context, failure.message);
    }
  }

  Future<void> _onContinue(BuildContext context) async {
    // Require every side on this screen to be selected (or already uploaded).
    if (!controller.isComplete(type)) {
      AppSnackBar.error(
        context,
        OnboardingStrings.uploadRequiredBeforeContinue,
      );
      return;
    }

    // Persist this document before moving on.
    final uploadFailure = await controller.uploadCurrentDocument(type);
    if (!context.mounted) return;
    if (uploadFailure != null) {
      AppSnackBar.error(context, uploadFailure.message);
      return;
    }

    final nextType = controller.nextIncompleteAfter(type);
    if (nextType != null) {
      Navigator.push(
        context,
        MaterialPageRoute<void>(
          builder: (_) =>
              DocumentUploadScreen(type: nextType, controller: controller),
        ),
      );
      return;
    }

    // Last document — submit for review, then the optional bank step.
    final submitFailure = await controller.submitForReview();
    if (!context.mounted) return;
    if (submitFailure != null) {
      AppSnackBar.error(context, submitFailure.message);
      return;
    }

    AppSnackBar.success(context, OnboardingStrings.submitSuccessMessage);
    // Final step: clear every onboarding screen so there is no way back.
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute<void>(
        builder: (_) => const BankDetailsScreen(allowBack: false),
      ),
      (_) => false,
    );
  }

  String _continueLabel(DocumentUploadContent content) {
    return controller.nextIncompleteAfter(type) == null
        ? OnboardingStrings.submitForReviewLabel
        : OnboardingStrings.uploadAndContinueLabel;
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
                      label: _continueLabel(content),
                      // Every side on this screen must be selected (or already uploaded).
                      enabled:
                          controller.isComplete(type) &&
                          !controller.isSubmitting,
                      isLoading: controller.isSubmitting,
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
