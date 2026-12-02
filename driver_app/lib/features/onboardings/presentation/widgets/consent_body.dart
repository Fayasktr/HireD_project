import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_checkbox_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_documents_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_usage_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_hero.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/privacy_policy_link.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

/// Scrollable content of the document info + consent screen.
///
/// Shown before the document uploads: what documents are needed, why
/// HireD collects them, the privacy policy, and the consent checkbox.
class ConsentBody extends StatelessWidget {
  const ConsentBody({super.key, required this.controller});

  final DocumentOnboardingController controller;

  Future<void> _openPrivacyPolicy() async {
    final uri = Uri.parse(OnboardingStrings.privacyPolicyUrl);
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space20,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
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
          PrivacyPolicyLink(onTap: _openPrivacyPolicy),
          const SizedBox(height: AppDimensions.space16),
          ListenableBuilder(
            listenable: controller,
            builder: (context, _) {
              return ConsentCheckboxCard(
                value: controller.consentAccepted,
                onChanged: controller.setConsentAccepted,
              );
            },
          ),
        ],
      ),
    );
  }
}
