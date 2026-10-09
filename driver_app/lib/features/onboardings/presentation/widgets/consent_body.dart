import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_checkbox_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_documents_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_usage_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_hero.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_header.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/privacy_policy_link.dart';
import 'package:flutter/material.dart';

/// Scrollable content of the consent screen.
class ConsentBody extends StatelessWidget {
  const ConsentBody({super.key, required this.controller});

  final DocumentOnboardingController controller;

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
            currentStep: DocumentType.values.length,
            totalSteps: DocumentType.values.length,
            showLabels: false,
          ),
          const SizedBox(height: AppDimensions.space24),
          const OnboardingHero(
            icon: AppAssets.shield,
            title: OnboardingStrings.consentTitle,
            subtitle: OnboardingStrings.consentSubtitle,
          ),
          const SizedBox(height: AppDimensions.space20),
          ConsentDocumentsCard(controller: controller),
          const SizedBox(height: AppDimensions.space12),
          const ConsentUsageCard(),
          const SizedBox(height: AppDimensions.space12),
          const PrivacyPolicyLink(),
          const SizedBox(height: AppDimensions.space16),
          ConsentCheckboxCard(
            value: controller.consentAccepted,
            onChanged: controller.setConsentAccepted,
          ),
        ],
      ),
    );
  }
}
