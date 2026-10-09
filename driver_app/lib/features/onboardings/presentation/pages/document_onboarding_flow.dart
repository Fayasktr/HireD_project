import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_upload_screen.dart';
import 'package:flutter/material.dart';

/// Entry point of document onboarding.
///
/// Owns the [DocumentOnboardingController] for the whole flow: later steps are
/// pushed on top of this route, so the controller outlives all of them.
class DocumentOnboardingFlow extends StatefulWidget {
  const DocumentOnboardingFlow({super.key});

  @override
  State<DocumentOnboardingFlow> createState() => _DocumentOnboardingFlowState();
}

class _DocumentOnboardingFlowState extends State<DocumentOnboardingFlow> {
  late final DocumentOnboardingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = OnboardingInjector.createController();
    _controller.hydrateUploadFlags();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return DocumentUploadScreen(
      type: DocumentType.values.first,
      controller: _controller,
    );
  }
}
