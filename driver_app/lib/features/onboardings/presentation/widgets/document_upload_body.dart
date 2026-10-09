import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/document_upload_content.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/document_upload_section.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/encryption_banner.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_hero.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_header.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/photo_tips_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/why_we_need_this_card.dart';
import 'package:flutter/material.dart';

/// Scrollable content shared by the four document upload steps.
class DocumentUploadBody extends StatelessWidget {
  const DocumentUploadBody({
    super.key,
    required this.type,
    required this.content,
    required this.controller,
    required this.onSlotTap,
  });

  final DocumentType type;
  final DocumentUploadContent content;
  final DocumentOnboardingController controller;
  final ValueChanged<DocumentSide> onSlotTap;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space4,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          OnboardingStepHeader(
            currentStep: type.step,
            totalSteps: DocumentType.values.length,
          ),
          const SizedBox(height: AppDimensions.space24),
          OnboardingHero(
            icon: content.heroIcon,
            title: content.title,
            subtitle: content.subtitle,
          ),
          const SizedBox(height: AppDimensions.space20),
          WhyWeNeedThisCard(message: content.whyWeNeedThis),
          const SizedBox(height: AppDimensions.space20),
          DocumentUploadSection(
            type: type,
            slotLabels: content.slotLabels,
            controller: controller,
            onSlotTap: onSlotTap,
          ),
          if (content.showEncryptionBanner) ...[
            const SizedBox(height: AppDimensions.space20),
            EncryptionBanner(tag: content.encryptionTag),
          ],
          const SizedBox(height: AppDimensions.space20),
          PhotoTipsCard(tips: content.tips),
        ],
      ),
    );
  }
}
