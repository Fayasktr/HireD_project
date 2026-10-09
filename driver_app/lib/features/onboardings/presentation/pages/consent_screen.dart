import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_body.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';

/// Final onboarding step — review shared documents and give consent.
class ConsentScreen extends StatelessWidget {
  const ConsentScreen({super.key, required this.controller});

  final DocumentOnboardingController controller;

  void _onSubmit() {
    // Document upload to the backend wires here once the API contract exists.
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
            Expanded(child: ConsentBody(controller: controller)),
            PrimaryBottomBar(
              label: OnboardingStrings.acceptAndSubmit,
              enabled:
                  controller.consentAccepted && controller.allDocumentsComplete,
              onPressed: _onSubmit,
            ),
          ],
        ),
      ),
    );
  }
}
