import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_upload_phase.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/consent_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_upload_screen.dart';
import 'package:flutter/material.dart';

/// Entry point of document onboarding.
///
/// Owns the [DocumentOnboardingController] for the whole flow: later steps are
/// pushed on top of this route, so the controller outlives all of them.
class DocumentOnboardingFlow extends StatefulWidget {
  const DocumentOnboardingFlow({
    super.key,
    this.initialType,
    this.openConsent = false,
  });

  /// First document screen to show (defaults to first incomplete / DL).
  final DocumentType? initialType;

  /// When true, open consent after hydrating upload flags (all docs done).
  final bool openConsent;

  @override
  State<DocumentOnboardingFlow> createState() => _DocumentOnboardingFlowState();
}

class _DocumentOnboardingFlowState extends State<DocumentOnboardingFlow> {
  late final DocumentOnboardingController _controller;
  bool _ready = false;
  late DocumentType _startType;
  late bool _showConsent;

  @override
  void initState() {
    super.initState();
    _controller = OnboardingInjector.createController();
    _startType = widget.initialType ?? DocumentType.drivingLicence;
    _showConsent = widget.openConsent;
    _prepare();
  }

  Future<void> _prepare() async {
    await _controller.hydrateUploadFlags();

    final start = widget.initialType ??
        DocumentType.values.firstWhere(
          (type) =>
              _controller.phaseFor(type) != DocumentUploadPhase.uploaded,
          orElse: () => DocumentType.drivingLicence,
        );

    final allUploaded = DocumentType.values.every(
      (type) => _controller.phaseFor(type) == DocumentUploadPhase.uploaded,
    );

    if (!mounted) return;
    setState(() {
      _startType = start;
      _showConsent = widget.openConsent || allUploaded;
      _ready = true;
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!_ready) {
      return const Scaffold(
        backgroundColor: AppColors.scaffoldBackground,
        body: Center(child: CircularProgressIndicator()),
      );
    }

    if (_showConsent) {
      return ConsentScreen(controller: _controller);
    }

    return DocumentUploadScreen(
      type: _startType,
      controller: _controller,
    );
  }
}
